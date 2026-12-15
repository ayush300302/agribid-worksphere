import asyncio
import json

from fastapi import APIRouter, Cookie, Depends, HTTPException, Query, Request, status
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user, require_roles
from app.core.security import decode_access_token
from app.db.session import SessionLocal, get_db
from app.models.user import User
from app.schemas.notification import (
    DeadlineReminderRunResponse,
    NotificationListResponse,
    NotificationPreferenceResponse,
    NotificationPreferenceUpdate,
    NotificationResponse,
)
from app.services.notification import (
    generate_deadline_notifications,
    get_preferences_for_user,
    list_my_notifications,
    mark_all_notifications_read,
    mark_notification_read,
    update_preferences_for_user,
)
from app.services.notification_stream import notification_broker


router = APIRouter(
    prefix="/notifications",
    tags=["Notifications"],
)


@router.get("/", response_model=NotificationListResponse)
def get_my_notifications(
    unread_only: bool = Query(default=False),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return list_my_notifications(
        db=db,
        current_user=current_user,
        unread_only=unread_only,
        page=page,
        page_size=page_size,
    )


def _authenticate_sse_user_id(access_token: str | None) -> int:
    if not access_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication cookie missing",
        )

    payload = decode_access_token(access_token)
    if payload is None or payload.get("sub") is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        )

    try:
        user_id = int(payload["sub"])
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid user ID",
        )

    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.id == user_id))
        if user is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not found",
            )
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is inactive",
            )
        return user.id


@router.get("/stream")
async def stream_my_notifications(
    request: Request,
    access_token: str | None = Cookie(default=None),
):
    """Real-time Server-Sent Events (SSE) stream without holding a DB session open."""
    user_id = _authenticate_sse_user_id(access_token)
    queue = notification_broker.subscribe(user_id)

    async def event_generator():
        try:
            yield 'event: connected\ndata: {"status":"ok"}\n\n'
            while not await request.is_disconnected():
                try:
                    payload = await asyncio.wait_for(queue.get(), timeout=25.0)
                    yield f"event: notification\ndata: {json.dumps(payload)}\n\n"
                except asyncio.TimeoutError:
                    yield ": keepalive\n\n"
        finally:
            notification_broker.unsubscribe(user_id, queue)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.patch("/read-all")
def read_all_notifications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return mark_all_notifications_read(
        db=db,
        current_user=current_user,
    )


@router.get("/preferences", response_model=NotificationPreferenceResponse)
def get_my_notification_preferences(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_preferences_for_user(
        db=db,
        current_user=current_user,
    )


@router.patch("/preferences", response_model=NotificationPreferenceResponse)
def update_my_notification_preferences(
    preference_data: NotificationPreferenceUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return update_preferences_for_user(
        db=db,
        current_user=current_user,
        update_data=preference_data.model_dump(exclude_unset=True),
    )


@router.post("/reminders/run", response_model=DeadlineReminderRunResponse)
def run_deadline_reminders(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin", "Project Manager")),
):
    return generate_deadline_notifications(
        db=db,
        current_user=current_user,
    )


@router.patch("/{notification_id}/read", response_model=NotificationResponse)
def read_single_notification(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return mark_notification_read(
        db=db,
        notification_id=notification_id,
        current_user=current_user,
    )
