import uuid
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.models.push_subscription import PushSubscription


class PushSubscriptionRepository:
    @staticmethod
    def upsert(
        db: Session,
        user_id: uuid.UUID,
        endpoint: str,
        p256dh: str,
        auth: str,
        user_agent: str | None = None,
    ) -> PushSubscription:
        now = datetime.now(timezone.utc)
        subscription = (
            db.query(PushSubscription)
            .filter(PushSubscription.endpoint == endpoint)
            .first()
        )
        if subscription is None:
            subscription = PushSubscription(
                user_id=user_id,
                endpoint=endpoint,
                p256dh=p256dh,
                auth=auth,
                user_agent=user_agent,
                is_active=True,
                last_seen_at=now,
            )
            db.add(subscription)
        else:
            subscription.user_id = user_id
            subscription.p256dh = p256dh
            subscription.auth = auth
            subscription.user_agent = user_agent
            subscription.is_active = True
            subscription.last_seen_at = now
        db.flush()
        return subscription

    @staticmethod
    def list_active_by_user(
        db: Session, user_id: uuid.UUID
    ) -> list[PushSubscription]:
        return (
            db.query(PushSubscription)
            .filter(
                PushSubscription.user_id == user_id,
                PushSubscription.is_active.is_(True),
            )
            .all()
        )

    @staticmethod
    def deactivate_by_endpoint(
        db: Session, user_id: uuid.UUID, endpoint: str
    ) -> bool:
        updated = (
            db.query(PushSubscription)
            .filter(
                PushSubscription.user_id == user_id,
                PushSubscription.endpoint == endpoint,
            )
            .update({"is_active": False}, synchronize_session=False)
        )
        db.flush()
        return bool(updated)

    @staticmethod
    def deactivate(db: Session, subscription: PushSubscription) -> None:
        subscription.is_active = False
        db.flush()
