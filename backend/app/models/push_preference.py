import uuid
from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, ForeignKey, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.session import Base

DEFAULT_DAILY_TIME = "09:00"


class PushPreference(Base):
    __tablename__ = "push_preferences"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        primary_key=True,
    )
    enabled: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    daily_motivation: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True
    )
    due_reminders: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True
    )
    invites: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True
    )
    daily_time: Mapped[str] = mapped_column(
        String(5), nullable=False, default=DEFAULT_DAILY_TIME
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    user = relationship("User", back_populates="push_preference")
