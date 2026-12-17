import json

from fastapi import APIRouter, Depends, Header, Query, Request
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user, require_roles
from app.db.session import get_db
from app.models.user import User
from app.schemas.github import (
    GitHubActivityListResponse,
    GitHubActivityResponse,
    GitHubSimulateRequest,
)
from app.services.github import (
    list_github_activities,
    process_github_webhook,
    simulate_github_event,
    verify_github_signature,
)

router = APIRouter(tags=["GitHub Activity"])


@router.post("/webhooks/github")
async def receive_github_webhook(
    request: Request,
    x_github_event: str = Header(default="push"),
    x_hub_signature_256: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    raw_body = await request.body()
    verify_github_signature(raw_body, x_hub_signature_256)
    payload = json.loads(raw_body.decode("utf-8") or "{}")
    return process_github_webhook(db=db, event_name=x_github_event, payload=payload)


@router.get("/github/activity", response_model=GitHubActivityListResponse)
def get_github_activity(
    project_id: int | None = Query(default=None),
    ticket_id: int | None = Query(default=None),
    event_type: str | None = Query(default=None),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return list_github_activities(
        db=db,
        project_id=project_id,
        ticket_id=ticket_id,
        event_type=event_type,
        search=search,
    )


@router.post("/github/simulate", response_model=GitHubActivityResponse)
def simulate_github_activity(
    data: GitHubSimulateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin", "Project Manager")),
):
    return simulate_github_event(
        db=db,
        current_user=current_user,
        event_type=data.event_type,
        repository=data.repository,
        branch=data.branch,
        title=data.title,
        author_name=data.author_name,
        pr_number=data.pr_number,
        status_value=data.status,
    )
