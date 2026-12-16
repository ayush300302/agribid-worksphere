from fastapi import APIRouter, Depends, Query
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.core.config import settings
from app.db.session import get_db
from app.models.user import User
from app.services.google_calendar import (
    build_google_connect_url,
    disconnect_google,
    get_google_status,
    handle_google_callback,
    list_google_calendar_events,
    sync_worksphere_to_google,
)

router = APIRouter(
    prefix="/integrations/google",
    tags=["Google Calendar"],
)


@router.get("/connect")
def google_connect(current_user: User = Depends(get_current_user)):
    return {"auth_url": build_google_connect_url(current_user)}


@router.get("/callback")
def google_callback(
    code: str = Query(...),
    state: str = Query(...),
    db: Session = Depends(get_db),
):
    handle_google_callback(db=db, code=code, state=state)
    return RedirectResponse(
        url=f"{settings.FRONTEND_URL.rstrip('/')}/dashboard/calendar?google_connected=true"
    )


@router.get("/status")
def google_status(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_google_status(db=db, current_user=current_user)


@router.delete("/disconnect")
def google_disconnect(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return disconnect_google(db=db, current_user=current_user)


@router.get("/events")
def google_events(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return list_google_calendar_events(db=db, current_user=current_user)


@router.post("/sync")
def google_sync(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return sync_worksphere_to_google(db=db, current_user=current_user)