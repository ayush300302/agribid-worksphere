from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode

import httpx
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.config import settings
from app.core.security import create_access_token, decode_access_token
from app.models.google_integration import GoogleIntegration
from app.models.sprint import Sprint
from app.models.ticket import Ticket
from app.models.user import User

GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v2/userinfo"
GOOGLE_CALENDAR_EVENTS_URL = (
    "https://www.googleapis.com/calendar/v3/calendars/primary/events"
)
GOOGLE_SCOPES = (
    "https://www.googleapis.com/auth/calendar.events "
    "https://www.googleapis.com/auth/userinfo.email"
)


def _require_google_config() -> None:
    if not settings.GOOGLE_CLIENT_ID or not settings.GOOGLE_CLIENT_SECRET:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Google Calendar OAuth credentials are not configured",
        )


def build_google_connect_url(current_user: User) -> str:
    _require_google_config()
    state = create_access_token(
        data={"sub": str(current_user.id), "purpose": "google_oauth"}
    )
    params = {
        "client_id": settings.GOOGLE_CLIENT_ID,
        "redirect_uri": settings.GOOGLE_REDIRECT_URI,
        "response_type": "code",
        "scope": GOOGLE_SCOPES,
        "access_type": "offline",
        "prompt": "consent",
        "state": state,
    }
    return f"{GOOGLE_AUTH_URL}?{urlencode(params)}"


def handle_google_callback(db: Session, code: str, state: str) -> GoogleIntegration:
    _require_google_config()
    payload = decode_access_token(state)
    if not payload or payload.get("purpose") != "google_oauth" or not payload.get("sub"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired Google OAuth state",
        )

    user_id = int(payload["sub"])

    with httpx.Client(timeout=15.0) as client:
        token_resp = client.post(
            GOOGLE_TOKEN_URL,
            data={
                "code": code,
                "client_id": settings.GOOGLE_CLIENT_ID,
                "client_secret": settings.GOOGLE_CLIENT_SECRET,
                "redirect_uri": settings.GOOGLE_REDIRECT_URI,
                "grant_type": "authorization_code",
            },
        )
        if token_resp.status_code != 200:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Failed to exchange Google authorization code",
            )
        tokens = token_resp.json()

        access_token = tokens["access_token"]
        refresh_token = tokens.get("refresh_token")
        expires_in = int(tokens.get("expires_in", 3600))
        expires_at = datetime.now(timezone.utc) + timedelta(seconds=expires_in)

        google_email: str | None = None
        userinfo_resp = client.get(
            GOOGLE_USERINFO_URL,
            headers={"Authorization": f"Bearer {access_token}"},
        )
        if userinfo_resp.status_code == 200:
            google_email = userinfo_resp.json().get("email")

    integration = db.scalar(
        select(GoogleIntegration).where(GoogleIntegration.user_id == user_id)
    )
    if integration:
        integration.access_token = access_token
        if refresh_token:
            integration.refresh_token = refresh_token
        integration.token_expires_at = expires_at
        if google_email:
            integration.google_email = google_email
    else:
        integration = GoogleIntegration(
            user_id=user_id,
            google_email=google_email,
            access_token=access_token,
            refresh_token=refresh_token,
            token_expires_at=expires_at,
        )
        db.add(integration)

    db.commit()
    db.refresh(integration)
    return integration


def _get_valid_access_token(db: Session, integration: GoogleIntegration) -> str:
    _require_google_config()
    now = datetime.now(timezone.utc)
    if integration.token_expires_at and integration.token_expires_at > now + timedelta(minutes=2):
        return integration.access_token

    if not integration.refresh_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Google session expired. Please reconnect Google Calendar.",
        )

    with httpx.Client(timeout=15.0) as client:
        resp = client.post(
            GOOGLE_TOKEN_URL,
            data={
                "client_id": settings.GOOGLE_CLIENT_ID,
                "client_secret": settings.GOOGLE_CLIENT_SECRET,
                "refresh_token": integration.refresh_token,
                "grant_type": "refresh_token",
            },
        )
        if resp.status_code != 200:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Failed to refresh Google token. Please reconnect.",
            )
        data = resp.json()

    integration.access_token = data["access_token"]
    integration.token_expires_at = now + timedelta(
        seconds=int(data.get("expires_in", 3600))
    )
    db.commit()
    return integration.access_token


def get_google_status(db: Session, current_user: User) -> dict:
    integration = db.scalar(
        select(GoogleIntegration).where(GoogleIntegration.user_id == current_user.id)
    )
    if not integration:
        return {"connected": False, "google_email": None}
    return {
        "connected": True,
        "google_email": integration.google_email,
    }


def disconnect_google(db: Session, current_user: User) -> dict:
    integration = db.scalar(
        select(GoogleIntegration).where(GoogleIntegration.user_id == current_user.id)
    )
    if integration:
        db.delete(integration)
        db.commit()
    return {"connected": False}


def list_google_calendar_events(db: Session, current_user: User) -> list[dict]:
    integration = db.scalar(
        select(GoogleIntegration).where(GoogleIntegration.user_id == current_user.id)
    )
    if not integration:
        return []

    token = _get_valid_access_token(db, integration)
    time_min = (datetime.now(timezone.utc) - timedelta(days=30)).isoformat()

    with httpx.Client(timeout=15.0) as client:
        resp = client.get(
            GOOGLE_CALENDAR_EVENTS_URL,
            headers={"Authorization": f"Bearer {token}"},
            params={
                "singleEvents": "true",
                "orderBy": "startTime",
                "timeMin": time_min,
                "maxResults": 100,
            },
        )
        if resp.status_code != 200:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Failed to fetch events from Google Calendar",
            )
        items = resp.json().get("items", [])

    return [
        {
            "id": ev.get("id"),
            "title": ev.get("summary") or "(No title)",
            "start": ev.get("start", {}).get("date") or ev.get("start", {}).get("dateTime"),
            "end": ev.get("end", {}).get("date") or ev.get("end", {}).get("dateTime"),
            "html_link": ev.get("htmlLink"),
        }
        for ev in items
    ]


def sync_worksphere_to_google(db: Session, current_user: User) -> dict:
    integration = db.scalar(
        select(GoogleIntegration).where(GoogleIntegration.user_id == current_user.id)
    )
    if not integration:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Connect Google Calendar first",
        )

    token = _get_valid_access_token(db, integration)
    tickets = list(
        db.scalars(
            select(Ticket)
            .options(selectinload(Ticket.project))
            .where(
                Ticket.is_deleted.is_(False),
                Ticket.due_date.is_not(None),
                Ticket.status.notin_(("Done", "Cancelled")),
                (Ticket.assignee_id == current_user.id)
                | (Ticket.tester_id == current_user.id)
                | (Ticket.reporter_id == current_user.id),
            )
            .limit(25)
        ).all()
    )

    synced = 0
    with httpx.Client(timeout=15.0) as client:
        for t in tickets:
            key = f"{t.project.key}-{t.id}" if t.project else f"TICKET-{t.id}"
            due_str = t.due_date.isoformat()
            resp = client.post(
                GOOGLE_CALENDAR_EVENTS_URL,
                headers={"Authorization": f"Bearer {token}"},
                json={
                    "summary": f"[{key}] {t.title}",
                    "description": f"AgriBid WorkSphere Ticket ({t.status} • {t.priority})",
                    "start": {"date": due_str},
                    "end": {"date": due_str},
                },
            )
            if resp.status_code in (200, 201):
                synced += 1

    return {"synced_events": synced}