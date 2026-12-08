import uuid
from datetime import datetime

from pydantic import (
    BaseModel,
    Field,
    field_validator,
    model_validator,
)


class PushSubscriptionKeys(BaseModel):
    p256dh: str = Field(..., min_length=1)
    auth: str = Field(..., min_length=1)


class PushSubscriptionCreate(BaseModel):
    endpoint: str = Field(..., min_length=1)
    keys: PushSubscriptionKeys
    user_agent: str | None = Field(default=None, max_length=512)
    old_endpoint: str | None = Field(default=None, max_length=2048)

    @model_validator(mode="before")
    @classmethod
    def accept_camel_case(cls, data):
        if isinstance(data, dict):
            data = dict(data)
            if "userAgent" in data:
                data["user_agent"] = data.pop("userAgent")
            if "oldEndpoint" in data:
                data["old_endpoint"] = data.pop("oldEndpoint")
        return data


class PushSubscriptionDelete(BaseModel):
    endpoint: str = Field(..., min_length=1)


class PushPreferenceResponse(BaseModel):
    user_id: uuid.UUID
    enabled: bool
    dailyMotivation: bool
    dueReminders: bool
    invites: bool
    dailyTime: str
    created_at: datetime
    updated_at: datetime


class PushPreferenceUpdate(BaseModel):
    enabled: bool | None = None
    daily_motivation: bool | None = None
    due_reminders: bool | None = None
    invites: bool | None = None
    daily_time: str | None = Field(
        default=None, pattern=r"^([01]\d|2[0-3]):[0-5]\d$"
    )

    @model_validator(mode="before")
    @classmethod
    def accept_camel_case(cls, data):
        if isinstance(data, dict):
            mapping = {
                "dailyMotivation": "daily_motivation",
                "dueReminders": "due_reminders",
                "dailyTime": "daily_time",
            }
            data = dict(data)
            for camel, snake in mapping.items():
                if camel in data:
                    data[snake] = data.pop(camel)
        return data

    @field_validator("daily_time")
    @classmethod
    def validate_daily_time(cls, value: str | None) -> str | None:
        if value is None:
            return None
        hour, minute = value.split(":")
        if int(hour) > 23 or int(minute) > 59:
            raise ValueError("Horário inválido")
        return value


class TestPushRequest(BaseModel):
    scheduled_in_seconds: int = Field(default=30, ge=1, le=300)
    message: str | None = Field(default=None, max_length=180)

    @model_validator(mode="before")
    @classmethod
    def accept_camel_case(cls, data):
        if isinstance(data, dict) and "scheduledInSeconds" in data:
            data = dict(data)
            data["scheduled_in_seconds"] = data.pop("scheduledInSeconds")
        return data


class VapidPublicKeyResponse(BaseModel):
    publicKey: str


class TestPushResponse(BaseModel):
    status: str
    scheduledInSeconds: int
    scheduled: bool
    message: str
