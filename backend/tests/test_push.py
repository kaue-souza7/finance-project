import uuid
from datetime import date, datetime, timezone
from decimal import Decimal
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from pywebpush import WebPushException
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings
from app.models.expense import Expense
from app.models.planning import Planning
from app.models.push_preference import PushPreference
from app.models.push_subscription import PushSubscription
from app.services import chat_invite_service, push_service


@pytest.fixture
def vapid(monkeypatch):
    monkeypatch.setattr(settings, "VAPID_PUBLIC_KEY", "public-test")
    monkeypatch.setattr(settings, "VAPID_PRIVATE_KEY", "private-test")
    monkeypatch.setattr(settings, "VAPID_SUBJECT", "mailto:test@finance.local")


def _subscription(
    db: Session, user_id: uuid.UUID, endpoint: str = "https://push.test/1"
) -> PushSubscription:
    subscription = PushSubscription(
        id=uuid.uuid4(),
        user_id=user_id,
        endpoint=endpoint,
        p256dh="p256dh-test",
        auth="auth-test",
        is_active=True,
    )
    db.add(subscription)
    db.commit()
    return subscription


def _preference(
    db: Session, user_id: uuid.UUID, **kwargs
) -> PushPreference:
    preference = PushPreference(
        user_id=user_id,
        enabled=kwargs.get("enabled", True),
        daily_motivation=kwargs.get("daily_motivation", True),
        due_reminders=kwargs.get("due_reminders", True),
        invites=kwargs.get("invites", True),
        daily_time=kwargs.get("daily_time", "09:00"),
    )
    db.add(preference)
    db.commit()
    return preference


def test_vapid_public_key(client: TestClient, monkeypatch):
    monkeypatch.setattr(settings, "VAPID_PUBLIC_KEY", "public-test")
    resp = client.get("/api/v1/push/vapid-public-key")
    assert resp.status_code == 200
    assert resp.json() == {"publicKey": "public-test"}


def test_vapid_public_key_not_configured(client: TestClient, monkeypatch):
    monkeypatch.setattr(settings, "VAPID_PUBLIC_KEY", "")
    resp = client.get("/api/v1/push/vapid-public-key")
    assert resp.status_code == 503


def test_subscription_and_preferences_flow(
    client: TestClient,
    db_session: Session,
    owner,
    owner_headers,
):
    payload = {
        "endpoint": "https://push.test/device-1",
        "keys": {"p256dh": "p256dh-1", "auth": "auth-1"},
        "userAgent": "iPhone Safari",
    }
    created = client.post(
        "/api/v1/push/subscriptions",
        json=payload,
        headers=owner_headers,
    )
    assert created.status_code == 204

    subscription = (
        db_session.query(PushSubscription)
        .filter(PushSubscription.endpoint == payload["endpoint"])
        .one()
    )
    assert subscription.user_id == owner.id
    assert subscription.is_active is True
    assert subscription.user_agent == "iPhone Safari"

    preferences = client.get(
        "/api/v1/push/preferences", headers=owner_headers
    )
    assert preferences.status_code == 200
    data = preferences.json()
    assert data["enabled"] is False
    assert data["dailyTime"] == "09:00"
    assert data["dailyMotivation"] is True

    updated = client.put(
        "/api/v1/push/preferences",
        json={
            "enabled": True,
            "dailyMotivation": False,
            "dailyTime": "18:30",
        },
        headers=owner_headers,
    )
    assert updated.status_code == 200
    assert updated.json()["enabled"] is True
    assert updated.json()["dailyMotivation"] is False
    assert updated.json()["dailyTime"] == "18:30"

    removed = client.request(
        "DELETE",
        "/api/v1/push/subscriptions",
        json={"endpoint": payload["endpoint"]},
        headers=owner_headers,
    )
    assert removed.status_code == 204
    db_session.refresh(subscription)
    assert subscription.is_active is False


def test_subscription_upsert_reassigns_endpoint(
    client: TestClient,
    db_session: Session,
    owner,
    other_user,
    owner_headers,
    other_headers,
):
    payload = {
        "endpoint": "https://push.test/shared-browser",
        "keys": {"p256dh": "p256dh-1", "auth": "auth-1"},
    }
    assert (
        client.post(
            "/api/v1/push/subscriptions",
            json=payload,
            headers=owner_headers,
        ).status_code
        == 204
    )
    assert (
        client.post(
            "/api/v1/push/subscriptions",
            json=payload,
            headers=other_headers,
        ).status_code
        == 204
    )

    subscription = (
        db_session.query(PushSubscription)
        .filter(PushSubscription.endpoint == payload["endpoint"])
        .one()
    )
    assert subscription.user_id == other_user.id


def test_subscription_with_old_endpoint_deactivates_previous(
    client: TestClient,
    db_session: Session,
    owner_headers,
):
    old_endpoint = "https://push.test/old-device"
    new_endpoint = "https://push.test/new-device"
    keys = {"p256dh": "p256dh-1", "auth": "auth-1"}

    assert (
        client.post(
            "/api/v1/push/subscriptions",
            json={"endpoint": old_endpoint, "keys": keys},
            headers=owner_headers,
        ).status_code
        == 204
    )
    assert (
        client.post(
            "/api/v1/push/subscriptions",
            json={
                "endpoint": new_endpoint,
                "keys": keys,
                "oldEndpoint": old_endpoint,
            },
            headers=owner_headers,
        ).status_code
        == 204
    )

    old = (
        db_session.query(PushSubscription)
        .filter(PushSubscription.endpoint == old_endpoint)
        .one()
    )
    new = (
        db_session.query(PushSubscription)
        .filter(PushSubscription.endpoint == new_endpoint)
        .one()
    )
    assert old.is_active is False
    assert new.is_active is True


def test_push_requires_authentication(client: TestClient):
    assert client.get("/api/v1/push/preferences").status_code == 401
    assert client.post("/api/v1/push/subscriptions", json={}).status_code == 401
    assert client.post("/api/v1/push/test", json={}).status_code == 401



def test_test_endpoint_schedules_without_waiting(
    client: TestClient, owner_headers, monkeypatch
):
    calls = []
    monkeypatch.setattr(
        "app.api.v1.push.schedule_test_push",
        lambda user_id, message, seconds: calls.append(
            (user_id, message, seconds)
        ),
    )

    resp = client.post(
        "/api/v1/push/test",
        json={"scheduledInSeconds": 5, "message": "Olá"},
        headers=owner_headers,
    )
    assert resp.status_code == 202
    body = resp.json()
    assert body["status"] == "scheduled"
    assert body["scheduledInSeconds"] == 5
    assert body["scheduled"] is True
    assert calls and calls[0][1] == "Olá"
    assert calls[0][2] == 5


def test_test_endpoint_accepts_empty_body(
    client: TestClient, owner_headers, monkeypatch
):
    calls = []
    monkeypatch.setattr(
        "app.api.v1.push.schedule_test_push",
        lambda user_id, message, seconds: calls.append(
            (user_id, message, seconds)
        ),
    )

    resp = client.post("/api/v1/push/test", headers=owner_headers)
    assert resp.status_code == 202
    assert resp.json()["scheduledInSeconds"] == 30
    assert calls[0][1] is None
    assert calls[0][2] == 30


def test_send_to_user_and_deactivate_on_gone(
    db_session: Session, owner, vapid, monkeypatch
):
    _subscription(db_session, owner.id)
    sent = []
    monkeypatch.setattr(
        push_service,
        "webpush",
        lambda **kwargs: sent.append(kwargs),
    )

    result = push_service.send_to_user(
        db_session,
        owner.id,
        push_service.build_payload("Título", "Corpo"),
    )
    assert result == {"sent": 1, "failed": 0, "deactivated": 0}
    assert sent[0]["subscription_info"]["endpoint"] == "https://push.test/1"

    def gone(**kwargs):
        raise WebPushException(
            "Gone", response=SimpleNamespace(status_code=410)
        )

    monkeypatch.setattr(push_service, "webpush", gone)
    result = push_service.send_to_user(
        db_session,
        owner.id,
        push_service.build_payload("Título", "Corpo"),
    )
    assert result == {"sent": 0, "failed": 0, "deactivated": 1}
    subscription = db_session.query(PushSubscription).one()
    assert subscription.is_active is False


def _use_test_database(monkeypatch, db_session: Session) -> None:
    factory = sessionmaker(bind=db_session.get_bind())
    monkeypatch.setattr(push_service, "SessionLocal", factory)


def _create_due_expense(
    db_session: Session, user_id: uuid.UUID, due_date: date
) -> None:
    planning = Planning(
        id=uuid.uuid4(),
        user_id=user_id,
        month=due_date.month,
        year=due_date.year,
        expected_revenue=Decimal("5000.00"),
        expected_expenses=Decimal("3000.00"),
        planned_investment=Decimal("500.00"),
    )
    db_session.add(planning)
    db_session.flush()
    db_session.add(
        Expense(
            id=uuid.uuid4(),
            planning_id=planning.id,
            category="Moradia",
            description="Aluguel",
            amount=Decimal("1800.00"),
            recurrence="monthly",
            due_date=due_date,
            paid=False,
        )
    )
    db_session.commit()


def test_due_reminders_are_sent_once_without_amounts(
    db_session: Session, owner, vapid, monkeypatch
):
    _use_test_database(monkeypatch, db_session)
    _preference(db_session, owner.id, due_reminders=True)
    _subscription(db_session, owner.id)
    today = datetime.now(push_service.TIMEZONE).date()
    _create_due_expense(db_session, owner.id, today)

    payloads = []
    monkeypatch.setattr(
        push_service,
        "webpush",
        lambda **kwargs: payloads.append(kwargs["data"]),
    )

    push_service.send_due_reminders(today=today)
    assert len(payloads) == 1
    assert "1 vencendo hoje" in payloads[0]
    assert "1800" not in payloads[0]

    push_service.send_due_reminders(today=today)
    assert len(payloads) == 1


def test_daily_motivation_respects_window_and_dedup(
    db_session: Session, owner, vapid, monkeypatch
):
    _use_test_database(monkeypatch, db_session)
    _preference(db_session, owner.id, daily_motivation=True, daily_time="09:00")
    _subscription(db_session, owner.id)

    payloads = []
    monkeypatch.setattr(
        push_service,
        "webpush",
        lambda **kwargs: payloads.append(kwargs["data"]),
    )

    now = datetime(2026, 12, 8, 12, 0, tzinfo=timezone.utc)  # 09:00 BRT
    push_service.dispatch_daily_motivation(now=now)
    assert len(payloads) == 1
    assert "daily_motivation" in payloads[0]

    push_service.dispatch_daily_motivation(now=now)
    assert len(payloads) == 1


def test_chat_invite_triggers_push(
    db_session: Session, owner, other_user, monkeypatch
):
    calls = []
    monkeypatch.setattr(
        chat_invite_service,
        "notify_invite",
        lambda *args, **kwargs: calls.append(args),
    )

    result = chat_invite_service.ChatInviteService(db_session).send_invite(
        str(owner.id), other_user.email
    )

    assert result.status == "pending"
    assert calls
    assert calls[0][0] == other_user.id
    assert calls[0][1] == "chat"


def test_scheduler_registers_push_jobs(client: TestClient):
    from app.core.scheduler import get_scheduler

    scheduler = get_scheduler()
    assert scheduler is not None
    job_ids = {job.id for job in scheduler.get_jobs()}
    assert "push_due_reminders_daily" in job_ids
    assert "push_daily_motivation_dispatch" in job_ids
    assert "push_log_cleanup_daily" in job_ids


def test_schedule_test_push_uses_date_job(monkeypatch):
    calls = []

    class FakeScheduler:
        running = True

        def add_job(self, *args, **kwargs):
            calls.append((args, kwargs))

    monkeypatch.setattr(
        "app.core.scheduler.get_scheduler", lambda: FakeScheduler()
    )

    assert push_service.schedule_test_push(uuid.uuid4(), "Teste", 30)
    assert calls
    assert calls[0][1]["trigger"] == "date"
    assert calls[0][1]["args"][1] == "Teste"

