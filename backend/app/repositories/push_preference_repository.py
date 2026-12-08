import uuid

from sqlalchemy.orm import Session

from app.models.push_preference import PushPreference


class PushPreferenceRepository:
    @staticmethod
    def get_by_user(
        db: Session, user_id: uuid.UUID
    ) -> PushPreference | None:
        return (
            db.query(PushPreference)
            .filter(PushPreference.user_id == user_id)
            .first()
        )

    @staticmethod
    def get_or_create(db: Session, user_id: uuid.UUID) -> PushPreference:
        preference = PushPreferenceRepository.get_by_user(db, user_id)
        if preference is None:
            preference = PushPreference(user_id=user_id)
            db.add(preference)
            db.flush()
        return preference

    @staticmethod
    def list_with_daily_motivation(db: Session) -> list[PushPreference]:
        return (
            db.query(PushPreference)
            .filter(
                PushPreference.enabled.is_(True),
                PushPreference.daily_motivation.is_(True),
            )
            .all()
        )

    @staticmethod
    def list_with_due_reminders(db: Session) -> list[PushPreference]:
        return (
            db.query(PushPreference)
            .filter(
                PushPreference.enabled.is_(True),
                PushPreference.due_reminders.is_(True),
            )
            .all()
        )

    @staticmethod
    def update(
        db: Session, preference: PushPreference, values: dict
    ) -> PushPreference:
        for key, value in values.items():
            if value is not None and hasattr(preference, key):
                setattr(preference, key, value)
        db.flush()
        return preference
