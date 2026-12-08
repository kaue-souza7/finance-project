import uuid
from datetime import date, datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.models.push_notification_log import PushNotificationLog


class PushNotificationLogRepository:
    @staticmethod
    def was_sent(
        db: Session,
        user_id: uuid.UUID,
        notification_type: str,
        reference_date: date | None,
    ) -> bool:
        return (
            db.query(PushNotificationLog.id)
            .filter(
                PushNotificationLog.user_id == user_id,
                PushNotificationLog.type == notification_type,
                PushNotificationLog.reference_date == reference_date,
            )
            .first()
            is not None
        )

    @staticmethod
    def mark_sent(
        db: Session,
        user_id: uuid.UUID,
        notification_type: str,
        reference_date: date | None,
        reference_id: str | None = None,
    ) -> PushNotificationLog:
        entry = PushNotificationLog(
            user_id=user_id,
            type=notification_type,
            reference_date=reference_date,
            reference_id=reference_id,
        )
        db.add(entry)
        db.flush()
        return entry

    @staticmethod
    def delete_older_than(db: Session, days: int = 90) -> int:
        cutoff = datetime.now(timezone.utc) - timedelta(days=days)
        return (
            db.query(PushNotificationLog)
            .filter(PushNotificationLog.created_at < cutoff)
            .delete(synchronize_session=False)
        )
