import hashlib
import hmac
import re

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.config import settings
from app.models.github_activity import GitHubActivity
from app.models.project import Project
from app.models.ticket import Ticket
from app.models.user import User
from app.services.notification import create_notifications_for_users

TICKET_KEY_PATTERN = re.compile(r"\b([A-Z][A-Z0-9]+)-(\d+)\b")


def verify_github_signature(raw_body: bytes, signature_header: str | None) -> None:
    secret = settings.GITHUB_WEBHOOK_SECRET
    if not secret:
        return
    if not signature_header or not signature_header.startswith("sha256="):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid GitHub webhook signature",
        )
    expected = "sha256=" + hmac.new(
        secret.encode("utf-8"),
        raw_body,
        hashlib.sha256,
    ).hexdigest()
    if not hmac.compare_digest(expected, signature_header):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="GitHub webhook signature mismatch",
        )


def _find_linked_ticket(db: Session, text_blob: str) -> Ticket | None:
    for match in TICKET_KEY_PATTERN.finditer(text_blob.upper()):
        project_key, raw_id = match.group(1), match.group(2)
        ticket = db.scalar(
            select(Ticket)
            .join(Project, Ticket.project_id == Project.id)
            .options(selectinload(Ticket.project))
            .where(
                Ticket.id == int(raw_id),
                Ticket.is_deleted.is_(False),
                Project.key == project_key,
            )
        )
        if ticket:
            return ticket
    return None


def _notify_ticket_stakeholders(
    db: Session,
    ticket: Ticket | None,
    activity: GitHubActivity,
) -> None:
    if not ticket or not ticket.project:
        return
    recipients = [
        ticket.assignee_id,
        ticket.tester_id,
        ticket.project.project_manager_id,
    ]
    ticket_key = f"{ticket.project.key}-{ticket.id}"
    create_notifications_for_users(
        db=db,
        recipient_ids=recipients,
        notification_type="NEW_COMMENT",
        title=f"GitHub {activity.event_type.replace('_', ' ').title()}: {ticket_key}",
        message=f"{activity.author_name}: {activity.title}",
        project_id=ticket.project_id,
        ticket_id=ticket.id,
        exclude_actor=False,
    )


def _serialize_activity(item: GitHubActivity) -> dict:
    project_key = item.project.key if item.project else None
    ticket_key = (
        f"{item.ticket.project.key}-{item.ticket.id}"
        if item.ticket and item.ticket.project
        else None
    )
    return {
        "id": item.id,
        "project_id": item.project_id,
        "project_key": project_key,
        "ticket_id": item.ticket_id,
        "ticket_key": ticket_key,
        "event_type": item.event_type,
        "repository": item.repository,
        "branch": item.branch,
        "commit_sha": item.commit_sha,
        "pr_number": item.pr_number,
        "title": item.title,
        "author_name": item.author_name,
        "html_url": item.html_url,
        "status": item.status,
        "created_at": item.created_at,
    }


def process_github_webhook(
    db: Session,
    event_name: str,
    payload: dict,
) -> dict:
    repo = payload.get("repository", {}).get("full_name") or "unknown/repo"
    created_count = 0

    if event_name == "push":
        ref = payload.get("ref", "")
        branch = ref.replace("refs/heads/", "") if ref else None
        commits = payload.get("commits") or []
        for commit in commits[:10]:
            msg = (commit.get("message") or "").splitlines()[0][:500] or "Push commit"
            sha = (commit.get("id") or "")[:12] or None
            author = (
                commit.get("author", {}).get("name")
                or payload.get("pusher", {}).get("name")
                or "GitHub User"
            )
            url = commit.get("url")
            ticket = _find_linked_ticket(db, f"{branch or ''} {msg}")
            activity = GitHubActivity(
                project_id=ticket.project_id if ticket else None,
                ticket_id=ticket.id if ticket else None,
                event_type="push",
                repository=repo,
                branch=branch,
                commit_sha=sha,
                title=msg,
                author_name=author,
                html_url=url,
                status="pushed",
            )
            db.add(activity)
            _notify_ticket_stakeholders(db, ticket, activity)
            created_count += 1

    elif event_name == "pull_request":
        pr = payload.get("pull_request") or {}
        action = payload.get("action") or "opened"
        merged = bool(pr.get("merged"))
        pr_status = "merged" if merged else ("closed" if action == "closed" else "opened")
        title = (pr.get("title") or "Pull Request")[:500]
        branch = pr.get("head", {}).get("ref")
        author = pr.get("user", {}).get("login") or "GitHub User"
        ticket = _find_linked_ticket(db, f"{branch or ''} {title}")

        activity = GitHubActivity(
            project_id=ticket.project_id if ticket else None,
            ticket_id=ticket.id if ticket else None,
            event_type="pull_request",
            repository=repo,
            branch=branch,
            pr_number=pr.get("number"),
            title=title,
            author_name=author,
            html_url=pr.get("html_url"),
            status=pr_status,
        )
        db.add(activity)
        _notify_ticket_stakeholders(db, ticket, activity)
        created_count += 1

    db.commit()
    return {"processed": created_count}


def simulate_github_event(
    db: Session,
    current_user: User,
    event_type: str,
    repository: str,
    branch: str,
    title: str,
    author_name: str | None,
    pr_number: int | None,
    status_value: str,
) -> dict:
    ticket = _find_linked_ticket(db, f"{branch} {title}")
    activity = GitHubActivity(
        project_id=ticket.project_id if ticket else None,
        ticket_id=ticket.id if ticket else None,
        event_type=event_type,
        repository=repository,
        branch=branch,
        commit_sha="a1b2c3d" if event_type == "push" else None,
        pr_number=pr_number if event_type == "pull_request" else None,
        title=title,
        author_name=author_name or current_user.full_name,
        html_url=f"https://github.com/{repository}",
        status=status_value,
    )
    db.add(activity)
    _notify_ticket_stakeholders(db, ticket, activity)
    db.commit()

    loaded = db.scalar(
        select(GitHubActivity)
        .options(
            selectinload(GitHubActivity.project),
            selectinload(GitHubActivity.ticket).selectinload(Ticket.project),
        )
        .where(GitHubActivity.id == activity.id)
    )
    return _serialize_activity(loaded or activity)


def list_github_activities(
    db: Session,
    project_id: int | None = None,
    ticket_id: int | None = None,
    event_type: str | None = None,
    search: str | None = None,
) -> dict:
    stmt = (
        select(GitHubActivity)
        .options(
            selectinload(GitHubActivity.project),
            selectinload(GitHubActivity.ticket).selectinload(Ticket.project),
        )
        .order_by(GitHubActivity.created_at.desc(), GitHubActivity.id.desc())
    )
    if project_id is not None:
        stmt = stmt.where(GitHubActivity.project_id == project_id)
    if ticket_id is not None:
        stmt = stmt.where(GitHubActivity.ticket_id == ticket_id)
    if event_type:
        stmt = stmt.where(GitHubActivity.event_type == event_type)
    if search:
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            GitHubActivity.title.ilike(pattern)
            | GitHubActivity.repository.ilike(pattern)
            | GitHubActivity.author_name.ilike(pattern)
        )

    rows = list(db.scalars(stmt.limit(100)).all())
    linked_ticket_ids = {r.ticket_id for r in rows if r.ticket_id is not None}

    return {
        "items": [_serialize_activity(r) for r in rows],
        "summary": {
            "total_events": len(rows),
            "pushes": sum(1 for r in rows if r.event_type == "push"),
            "open_prs": sum(
                1 for r in rows if r.event_type == "pull_request" and r.status == "opened"
            ),
            "merged_prs": sum(
                1 for r in rows if r.event_type == "pull_request" and r.status == "merged"
            ),
            "linked_tickets": len(linked_ticket_ids),
        },
    }
