import json
import logging
import random
import threading
import uuid
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from pywebpush import WebPushException, webpush
from sqlalchemy.orm import Session

from app.core.config import settings
from app.database.session import SessionLocal
from app.models.expense import Expense
from app.models.planning import Planning
from app.repositories.push_notification_log_repository import (
    PushNotificationLogRepository,
)
from app.repositories.push_preference_repository import (
    PushPreferenceRepository,
)
from app.repositories.push_subscription_repository import (
    PushSubscriptionRepository,
)

logger = logging.getLogger(__name__)

TIMEZONE = ZoneInfo("America/Sao_Paulo")
DAILY_WINDOW_MINUTES = 5

DAILY_MOTIVATIONS = [
    "Planeje suas finanças e alcance sua liberdade.",
    "Um pequeno controle hoje evita um grande susto amanhã.",
    "Seu futuro financeiro começa com as escolhas de hoje.",
    "Anote, planeje, respire. O mês fica mais leve.",
    "Cada real no lugar certo é um passo a mais.",
    "Constância vale mais que perfeição.",
    "Revise seu orçamento hoje. Dois minutos bastam.",
    "Quem acompanha o mês não é surpreendido por ele.",
]


def is_configured() -> bool:
    return bool(settings.VAPID_PUBLIC_KEY and settings.VAPID_PRIVATE_KEY)


def build_payload(
    title: str,
    body: str,
    url: str = "/",
    notification_type: str = "general",
    tag: str | None = None,
    icon: str = "/pwa-icons/icon-192x192.svg",
) -> dict:
    return {
        "title": title,
        "body": body,
        "url": url,
        "icon": icon,
        "badge": icon,
        "tag": tag or notification_type,
        "type": notification_type,
        "renotify": False,
        "data": {"url": url, "type": notification_type},
    }


def send_to_user(
    db: Session,
    user_id: uuid.UUID,
    payload: dict,
) -> dict:
    """Envia para todas as inscrições ativas do usuário.

    Não faz commit. Retorna contadores e desativa inscrições inválidas.
    """
    subscriptions = PushSubscriptionRepository.list_active_by_user(
        db, user_id
    )
    if not subscriptions:
        return {"sent": 0, "failed": 0, "deactivated": 0}

    if not is_configured():
        logger.warning("Web Push sem VAPID configurado; envio ignorado")
        return {"sent": 0, "failed": 0, "deactivated": 0}

    sent = 0
    failed = 0
    deactivated = 0
    data = json.dumps(payload, ensure_ascii=False)

    for subscription in subscriptions:
        try:
            webpush(
                subscription_info={
                    "endpoint": subscription.endpoint,
                    "keys": {
                        "p256dh": subscription.p256dh,
                        "auth": subscription.auth,
                    },
                },
                data=data,
                vapid_private_key=settings.VAPID_PRIVATE_KEY,
                vapid_claims={"sub": settings.VAPID_SUBJECT},
                ttl=86400,
                timeout=10,
            )
            sent += 1
        except WebPushException as exc:
            status_code = exc.status_code
            body = ""
            if exc.response is not None:
                try:
                    body = exc.response.text[:300]
                except Exception:
                    body = ""
            if status_code in (404, 410):
                PushSubscriptionRepository.deactivate(db, subscription)
                deactivated += 1
                logger.info(
                    "Inscrição push desativada (user=%s, status=%s)",
                    user_id,
                    status_code,
                )
            elif status_code in (401, 403):
                # Chave VAPID trocada ou inscrição incompatível: precisa recriar no cliente.
                PushSubscriptionRepository.deactivate(db, subscription)
                deactivated += 1
                logger.warning(
                    "Inscrição push desativada por rejeição de autenticação (user=%s, status=%s, body=%s)",
                    user_id,
                    status_code,
                    body,
                )
            else:
                failed += 1
                logger.warning(
                    "Falha ao enviar push (user=%s, status=%s, body=%s): %s",
                    user_id,
                    status_code,
                    body,
                    exc,
                )
        except Exception:
            failed += 1
            logger.exception("Erro inesperado ao enviar push (user=%s)", user_id)

    return {"sent": sent, "failed": failed, "deactivated": deactivated}


def _send_with_new_session(
    user_id: uuid.UUID, payload: dict
) -> dict:
    db = SessionLocal()
    try:
        result = send_to_user(db, user_id, payload)
        db.commit()
        return result
    except Exception:
        db.rollback()
        logger.exception("Erro ao processar envio de push (user=%s)", user_id)
        return {"sent": 0, "failed": 0, "deactivated": 0}
    finally:
        db.close()


def send_test_push(user_id: str, message: str | None = None) -> None:
    body = message or (
        "Se você recebeu esta notificação, o Web Push está funcionando."
    )
    payload = build_payload(
        title="Finance: teste de notificação",
        body=body,
        url="/settings",
        notification_type="test",
        tag="push-test",
    )
    _send_with_new_session(uuid.UUID(user_id), payload)


def schedule_test_push(
    user_id: uuid.UUID, message: str | None, seconds: int = 30
) -> bool:
    from app.core.scheduler import get_scheduler

    scheduler = get_scheduler()
    if scheduler is not None and scheduler.running:
        run_date = datetime.now(timezone.utc) + timedelta(seconds=seconds)
        scheduler.add_job(
            send_test_push,
            trigger="date",
            run_date=run_date,
            args=[str(user_id), message],
            id=f"push_test_{uuid.uuid4().hex}",
            replace_existing=False,
            misfire_grace_time=300,
        )
        return True

    logger.warning(
        "Scheduler indisponível; teste de push enviado via thread em %ss",
        seconds,
    )
    timer = threading.Timer(
        seconds, send_test_push, args=(str(user_id), message)
    )
    timer.daemon = True
    timer.start()
    return True


def notify_invite(
    user_id: uuid.UUID | None,
    invitation_type: str,
    title: str,
    body: str,
    url: str,
    db: Session | None = None,
) -> None:
    """Push best-effort de convite. Nunca levanta exceção."""
    if user_id is None or not is_configured():
        return

    owns_session = db is None
    session = db or SessionLocal()
    try:
        preference = PushPreferenceRepository.get_by_user(session, user_id)
        if (
            preference is None
            or not preference.enabled
            or not preference.invites
        ):
            return
        payload = build_payload(
            title=title,
            body=body,
            url=url,
            notification_type="invite",
            tag=f"invite-{invitation_type}",
        )
        send_to_user(session, user_id, payload)
        session.commit()
    except Exception:
        session.rollback()
        logger.exception("Falha ao notificar convite (user=%s)", user_id)
    finally:
        if owns_session:
            session.close()


def _parse_daily_time(value: str) -> int:
    try:
        hour, minute = value.split(":")
        return int(hour) * 60 + int(minute)
    except (ValueError, AttributeError):
        return 9 * 60


def dispatch_daily_motivation(now: datetime | None = None) -> None:
    """Dispara a motivação diária para quem está na janela de horário."""
    if not is_configured():
        return

    local_now = (now or datetime.now(timezone.utc)).astimezone(TIMEZONE)
    today = local_now.date()
    current_minutes = local_now.hour * 60 + local_now.minute

    db = SessionLocal()
    try:
        preferences = (
            PushPreferenceRepository.list_with_daily_motivation(db)
        )
        for preference in preferences:
            preferred = _parse_daily_time(preference.daily_time)
            delta = (current_minutes - preferred) % (24 * 60)
            if delta >= DAILY_WINDOW_MINUTES:
                continue

            if PushNotificationLogRepository.was_sent(
                db, preference.user_id, "daily_motivation", today
            ):
                continue

            user = preference.user
            name = user.name.strip().split(" ")[0] if user else ""
            body = random.choice(DAILY_MOTIVATIONS)
            if name:
                body = f"{name}, {body[0].lower()}{body[1:]}"

            payload = build_payload(
                title="Finance",
                body=body,
                url="/",
                notification_type="daily_motivation",
                tag="daily-motivation",
            )
            result = send_to_user(db, preference.user_id, payload)
            if result["sent"] > 0:
                PushNotificationLogRepository.mark_sent(
                    db,
                    preference.user_id,
                    "daily_motivation",
                    today,
                )
                db.commit()

        db.commit()
    except Exception:
        db.rollback()
        logger.exception("Erro ao disparar motivação diária")
    finally:
        db.close()


def send_due_reminders(today: date | None = None) -> None:
    """Envia um resumo de contas não pagas que vencem hoje ou amanhã."""
    if not is_configured():
        return

    local_today = today or datetime.now(timezone.utc).astimezone(TIMEZONE).date()
    tomorrow = local_today + timedelta(days=1)

    db = SessionLocal()
    try:
        rows = (
            db.query(Planning.user_id, Expense.due_date)
            .join(Expense, Expense.planning_id == Planning.id)
            .filter(
                Expense.paid.is_(False),
                Expense.due_date.in_([local_today, tomorrow]),
            )
            .all()
        )
        counts: dict[uuid.UUID, dict[str, int]] = {}
        for user_id, due_date in rows:
            entry = counts.setdefault(user_id, {"today": 0, "tomorrow": 0})
            if due_date == local_today:
                entry["today"] += 1
            elif due_date == tomorrow:
                entry["tomorrow"] += 1

        allowed = {
            preference.user_id
            for preference in PushPreferenceRepository.list_with_due_reminders(
                db
            )
        }

        for user_id, entry in counts.items():
            if user_id not in allowed:
                continue
            if PushNotificationLogRepository.was_sent(
                db, user_id, "due_reminder", local_today
            ):
                continue

            parts = []
            if entry["today"]:
                parts.append(
                    f"{entry['today']} vencendo hoje"
                )
            if entry["tomorrow"]:
                parts.append(
                    f"{entry['tomorrow']} vencendo amanhã"
                )
            body = "Você tem " + " e ".join(parts) + "."
            payload = build_payload(
                title="Contas a vencer",
                body=body,
                url="/transactions",
                notification_type="due_reminder",
                tag="due-reminder",
            )
            result = send_to_user(db, user_id, payload)
            if result["sent"] > 0:
                PushNotificationLogRepository.mark_sent(
                    db, user_id, "due_reminder", local_today
                )
                db.commit()

        db.commit()
    except Exception:
        db.rollback()
        logger.exception("Erro ao enviar lembretes de vencimento")
    finally:
        db.close()


def cleanup_push_logs(days: int = 90) -> None:
    db = SessionLocal()
    try:
        removed = PushNotificationLogRepository.delete_older_than(db, days)
        db.commit()
        if removed:
            logger.info("Cleanup: %d logs de push removidos", removed)
    except Exception:
        db.rollback()
        logger.exception("Erro ao limpar logs de push")
    finally:
        db.close()
