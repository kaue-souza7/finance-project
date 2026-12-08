import uuid

from fastapi import APIRouter, Body, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.core.config import settings
from app.models.push_preference import PushPreference
from app.repositories.push_preference_repository import (
    PushPreferenceRepository,
)
from app.repositories.push_subscription_repository import (
    PushSubscriptionRepository,
)
from app.schemas.auth import UserResponse
from app.schemas.push import (
    PushPreferenceResponse,
    PushPreferenceUpdate,
    PushSubscriptionCreate,
    PushSubscriptionDelete,
    TestPushRequest,
    TestPushResponse,
    VapidPublicKeyResponse,
)
from app.services.push_service import schedule_test_push

router = APIRouter(prefix="/push", tags=["push"])


def _preference_response(
    preference: PushPreference,
) -> PushPreferenceResponse:
    return PushPreferenceResponse(
        user_id=preference.user_id,
        enabled=preference.enabled,
        dailyMotivation=preference.daily_motivation,
        dueReminders=preference.due_reminders,
        invites=preference.invites,
        dailyTime=preference.daily_time,
        created_at=preference.created_at,
        updated_at=preference.updated_at,
    )


@router.get("/vapid-public-key", response_model=VapidPublicKeyResponse)
def get_vapid_public_key():
    if not settings.VAPID_PUBLIC_KEY:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Web Push não configurado",
        )
    return VapidPublicKeyResponse(publicKey=settings.VAPID_PUBLIC_KEY)


@router.post("/subscriptions", status_code=status.HTTP_204_NO_CONTENT)
def create_subscription(
    data: PushSubscriptionCreate,
    current_user: UserResponse = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if data.old_endpoint and data.old_endpoint != data.endpoint:
        PushSubscriptionRepository.deactivate_by_endpoint(
            db, current_user.id, data.old_endpoint
        )
    PushSubscriptionRepository.upsert(
        db,
        current_user.id,
        data.endpoint,
        data.keys.p256dh,
        data.keys.auth,
        data.user_agent,
    )
    db.commit()


@router.delete("/subscriptions", status_code=status.HTTP_204_NO_CONTENT)
def delete_subscription(
    data: PushSubscriptionDelete,
    current_user: UserResponse = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    PushSubscriptionRepository.deactivate_by_endpoint(
        db, current_user.id, data.endpoint
    )
    db.commit()


@router.get("/preferences", response_model=PushPreferenceResponse)
def get_preferences(
    current_user: UserResponse = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    preference = PushPreferenceRepository.get_or_create(
        db, current_user.id
    )
    db.commit()
    db.refresh(preference)
    return _preference_response(preference)


@router.put("/preferences", response_model=PushPreferenceResponse)
def update_preferences(
    data: PushPreferenceUpdate,
    current_user: UserResponse = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    preference = PushPreferenceRepository.get_or_create(
        db, current_user.id
    )
    PushPreferenceRepository.update(
        db, preference, data.model_dump(exclude_unset=True)
    )
    db.commit()
    db.refresh(preference)
    return _preference_response(preference)


@router.post(
    "/test",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=TestPushResponse,
)
def send_test_notification(
    data: TestPushRequest | None = Body(default=None),
    current_user: UserResponse = Depends(get_current_user),
):
    request = data or TestPushRequest()
    schedule_test_push(
        uuid.UUID(str(current_user.id)),
        request.message,
        request.scheduled_in_seconds,
    )
    return TestPushResponse(
        status="scheduled",
        scheduledInSeconds=request.scheduled_in_seconds,
        scheduled=True,
        message="Notificação agendada.",
    )
