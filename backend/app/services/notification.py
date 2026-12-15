from datetime import date, datetime, timedelta, timezone
from math import ceil

from fastapi import HTTPException, status
from sqlalchemy import event, func, select
from sqlalchemy.orm import Session, selectinload

from app.models.notification import Notification, NotificationPreference
from app.models.project import Project
from app.models.ticket import Ticket
from app.models.user import User
from app.services.notification_stream import notification_broker


_PENDING_EVENTS_KEY = "_pending_notification_events"


@event.listens_for(Session, "after_commit")
def _publish_notifications_after_commit(session: Session) -> None:
    pending = session.info.pop(_PENDING_EVENTS_KEY, None)
    if not pending:
        return
    for user_id, payload in pending:
        notification_broker.publish_from_thread(user_id, payload)


@event.listens_for(Session, "after_rollback")
def _clear_notifications_after_rollback(session: Session) -> None:
    session.info.pop(_PENDING_EVENTS_KEY, None)


def _serialize_notification_event(item: Notification) -> dict:
    return {
        "id": item.id,
        "user_id": item.user_id,
        "actor_id": item.actor_id,
        "actor_name": None,
        "notification_type": item.notification_type,
        "title": item.title,
        "message": item.message,
        "project_id": item.project_id,
        "project_key": None,
        "ticket_id": item.ticket_id,
        "ticket_key": None,
        "is_read": bool(item.is_read),
        "read_at": item.read_at.isoformat() if item.read_at else None,
        "created_at": (
            item.created_at.isoformat()
            if item.created_at
            else datetime.now(timezone.utc).isoformat()
        ),
    }


NOTIFICATION_CATEGORY_MAP: dict[str, str] = {
    "TICKET_ASSIGNED": "notify_assignments",
    "TICKET_REASSIGNED": "notify_assignments",
    "TICKET_STATUS_CHANGED": "notify_status_changes",
    "TICKET_PRIORITY_CHANGED": "notify_status_changes",
    "REVIEW_REQUESTED": "notify_status_changes",
    "TESTING_REQUESTED": "notify_status_changes",
    "TICKET_REOPENED": "notify_status_changes",
    "TICKET_COMPLETED": "notify_status_changes",
    "NEW_COMMENT": "notify_comments_mentions",
    "USER_MENTIONED": "notify_comments_mentions",
    "TICKET_DUE_SOON": "notify_deadlines",
    "TICKET_OVERDUE": "notify_deadlines",
    "PROJECT_MEMBER_ADDED": "notify_project_updates",
    "PROJECT_INVITATION": "notify_project_updates",
    "SPRINT_STARTED": "notify_project_updates",
    "SPRINT_COMPLETED": "notify_project_updates",
}


def _notification_load_options():
    return (
        selectinload(Notification.actor),
        selectinload(Notification.project),
        selectinload(Notification.ticket).selectinload(Ticket.project),
    )


def get_or_create_preferences(
    db: Session,
    user_id: int,
) -> NotificationPreference:
    pref = db.scalar(
        select(NotificationPreference).where(
            NotificationPreference.user_id == user_id
        )
    )
    if not pref:
        pref = NotificationPreference(user_id=user_id)
        db.add(pref)
        db.flush()
    return pref


def create_notifications_for_users(
    db: Session,
    recipient_ids: list[int | None],
    notification_type: str,
    title: str,
    message: str,
    actor_id: int | None = None,
    project_id: int | None = None,
    ticket_id: int | None = None,
    dedup_prefix: str | None = None,
    exclude_actor: bool = True,
) -> list[Notification]:
    """Create persisted notification rows while honoring user preferences and dedup keys."""
    clean_ids: list[int] = []
    seen: set[int] = set()
    for uid in recipient_ids:
        if uid is None:
            continue
        if exclude_actor and actor_id is not None and uid == actor_id:
            continue
        if uid not in seen:
            seen.add(uid)
            clean_ids.append(uid)

    if not clean_ids:
        return []

    active_ids = set(
        db.scalars(
            select(User.id).where(
                User.id.in_(clean_ids),
                User.is_active.is_(True),
            )
        ).all()
    )
    if not active_ids:
        return []

    pref_field = NOTIFICATION_CATEGORY_MAP.get(notification_type)
    prefs = {
        p.user_id: p
        for p in db.scalars(
            select(NotificationPreference).where(
                NotificationPreference.user_id.in_(active_ids)
            )
        ).all()
    }

    existing_dedup_keys: set[str] = set()
    if dedup_prefix:
        candidate_keys = [f"{dedup_prefix}:{uid}" for uid in active_ids]
        existing_dedup_keys = set(
            db.scalars(
                select(Notification.dedup_key).where(
                    Notification.dedup_key.in_(candidate_keys)
                )
            ).all()
        )

    created: list[Notification] = []
    for uid in clean_ids:
        if uid not in active_ids:
            continue
        pref = prefs.get(uid)
        if pref and pref_field and not getattr(pref, pref_field, True):
            continue

        dedup_key = f"{dedup_prefix}:{uid}" if dedup_prefix else None
        if dedup_key and dedup_key in existing_dedup_keys:
            continue

        item = Notification(
            user_id=uid,
            actor_id=actor_id,
            notification_type=notification_type,
            title=title[:200],
            message=message,
            project_id=project_id,
            ticket_id=ticket_id,
            dedup_key=dedup_key,
        )
        db.add(item)
        created.append(item)

    if created:
        db.flush()
        pending = db.info.setdefault(_PENDING_EVENTS_KEY, [])
        for item in created:
            pending.append((item.user_id, _serialize_notification_event(item)))

    return created


def list_my_notifications(
    db: Session,
    current_user: User,
    unread_only: bool = False,
    page: int = 1,
    page_size: int = 20,
) -> dict:
    base_where = [Notification.user_id == current_user.id]

    unread_count = (
        db.scalar(
            select(func.count(Notification.id)).where(
                Notification.user_id == current_user.id,
                Notification.is_read.is_(False),
            )
        )
        or 0
    )

    conditions = list(base_where)
    if unread_only:
        conditions.append(Notification.is_read.is_(False))

    total = (
        db.scalar(select(func.count(Notification.id)).where(*conditions)) or 0
    )
    total_pages = max(1, ceil(total / page_size)) if total > 0 else 1

    statement = (
        select(Notification)
        .options(*_notification_load_options())
        .where(*conditions)
        .order_by(Notification.created_at.desc(), Notification.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    items = list(db.scalars(statement).all())

    return {
        "items": items,
        "total": total,
        "unread_count": unread_count,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
    }


def mark_notification_read(
    db: Session,
    notification_id: int,
    current_user: User,
) -> Notification:
    item = db.scalar(
        select(Notification)
        .options(*_notification_load_options())
        .where(Notification.id == notification_id)
    )
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found",
        )

    if item.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You cannot access another user's notification",
        )

    if not item.is_read:
        item.is_read = True
        item.read_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(item)

    return item


def mark_all_notifications_read(
    db: Session,
    current_user: User,
) -> dict:
    unread_rows = list(
        db.scalars(
            select(Notification).where(
                Notification.user_id == current_user.id,
                Notification.is_read.is_(False),
            )
        ).all()
    )
    now = datetime.now(timezone.utc)
    for row in unread_rows:
        row.is_read = True
        row.read_at = now
    db.commit()
    return {"marked_read": len(unread_rows)}


def get_preferences_for_user(
    db: Session,
    current_user: User,
) -> NotificationPreference:
    pref = get_or_create_preferences(db, current_user.id)
    db.commit()
    db.refresh(pref)
    return pref


def update_preferences_for_user(
    db: Session,
    current_user: User,
    update_data: dict,
) -> NotificationPreference:
    pref = get_or_create_preferences(db, current_user.id)
    for key, value in update_data.items():
        if value is not None and hasattr(pref, key):
            setattr(pref, key, value)
    db.commit()
    db.refresh(pref)
    return pref


def generate_deadline_notifications(
    db: Session,
    current_user: User | None = None,
) -> dict[str, int]:
    """Idempotently generate due-soon (<= 2 days) and overdue notifications."""
    today = date.today()
    soon_cutoff = today + timedelta(days=2)

    stmt = (
        select(Ticket)
        .options(selectinload(Ticket.project))
        .where(
            Ticket.is_deleted.is_(False),
            Ticket.due_date.is_not(None),
            Ticket.status.notin_(("Done", "Cancelled")),
            Ticket.due_date <= soon_cutoff,
        )
    )
    if current_user is not None:
        role_name = current_user.role.name.lower()
        if role_name == "project manager":
            stmt = stmt.join(Project, Ticket.project_id == Project.id).where(
                Project.project_manager_id == current_user.id
            )
        elif role_name != "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Admins and Project Managers can trigger deadline reminders",
            )

    tickets = list(db.scalars(stmt).all())
    due_soon_created = 0
    overdue_created = 0

    for ticket in tickets:
        if not ticket.due_date or not ticket.project:
            continue
        if ticket.project.status == "Archived":
            continue

        recipients = [
            ticket.assignee_id,
            ticket.tester_id,
            ticket.project.project_manager_id,
        ]
        ticket_key = f"{ticket.project.key}-{ticket.id}"
        due_iso = ticket.due_date.isoformat()

        if ticket.due_date < today:
            created = create_notifications_for_users(
                db=db,
                recipient_ids=recipients,
                notification_type="TICKET_OVERDUE",
                title=f"Overdue: {ticket_key}",
                message=(
                    f"{ticket_key} ({ticket.title}) was due on {due_iso} "
                    f"and is currently {ticket.status}."
                ),
                project_id=ticket.project_id,
                ticket_id=ticket.id,
                dedup_prefix=f"overdue:{ticket.id}:{due_iso}",
                exclude_actor=False,
            )
            overdue_created += len(created)
        else:
            created = create_notifications_for_users(
                db=db,
                recipient_ids=recipients,
                notification_type="TICKET_DUE_SOON",
                title=f"Due Soon: {ticket_key}",
                message=(
                    f"{ticket_key} ({ticket.title}) is due on {due_iso}."
                ),
                project_id=ticket.project_id,
                ticket_id=ticket.id,
                dedup_prefix=f"due_soon:{ticket.id}:{due_iso}",
                exclude_actor=False,
            )
            due_soon_created += len(created)

    db.commit()
    return {
        "due_soon_created": due_soon_created,
        "overdue_created": overdue_created,
    }
