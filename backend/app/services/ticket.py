from datetime import date, datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import String, case, cast, func, or_, select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session, selectinload

from app.models.label import Label, TicketLabel
from app.models.project import Project
from app.models.project_member import ProjectMember
from app.models.sprint import Sprint
from app.models.ticket import Ticket
from app.models.ticket_activity import TicketActivity
from app.models.ticket_assignment_history import TicketAssignmentHistory
from app.models.ticket_attachment import TicketAttachment
from app.models.ticket_comment import TicketComment
from app.models.ticket_status_history import TicketStatusHistory
from app.models.user import User
from app.schemas.ticket import TicketCreate, TicketUpdate
from app.services.notification import create_notifications_for_users
from app.services.project import authorize_project_access


# ---------------------------------------------------------
# CONSTANTS
# ---------------------------------------------------------

TICKET_TYPES = {
    "Epic",
    "Story",
    "Task",
    "Subtask",
    "Bug",
    "Improvement",
    "Technical Debt",
}

EPIC_CHILD_TYPES = {
    "Story",
    "Task",
    "Bug",
    "Improvement",
    "Technical Debt",
}

TICKET_STATUSES = {
    "Backlog",
    "To Do",
    "In Progress",
    "In Review",
    "Testing",
    "Done",
    "Blocked",
    "Reopened",
    "Cancelled",
}

TICKET_PRIORITIES = {
    "Low",
    "Medium",
    "High",
    "Critical",
}


# ---------------------------------------------------------
# STATUS TRANSITIONS
# ---------------------------------------------------------

ADMIN_TRANSITIONS = {
    "Backlog": {"To Do", "Cancelled"},
    "To Do": {"Backlog", "In Progress", "Blocked", "Cancelled"},
    "In Progress": {"To Do", "In Review", "Blocked", "Cancelled"},
    "In Review": {"In Progress", "Testing", "Blocked", "Cancelled"},
    "Testing": {"Done", "In Progress", "Reopened", "Blocked", "Cancelled"},
    "Blocked": {"To Do", "In Progress", "Testing", "Cancelled"},
    "Done": {"Reopened"},
    "Reopened": {"To Do", "In Progress", "Cancelled"},
    "Cancelled": {"Backlog", "To Do", "Reopened"},
}

PROJECT_MANAGER_TRANSITIONS = {
    "Backlog": {"To Do", "Cancelled"},
    "To Do": {"Backlog", "In Progress", "Blocked", "Cancelled"},
    "In Progress": {"To Do", "In Review", "Blocked", "Cancelled"},
    "In Review": {"Testing", "In Progress", "Blocked", "Cancelled"},
    "Testing": {"In Progress", "Reopened", "Blocked", "Cancelled"},
    "Blocked": {"To Do", "In Progress", "Testing", "Cancelled"},
    "Done": {"Reopened"},
    "Reopened": {"To Do", "In Progress", "Cancelled"},
    "Cancelled": {"Backlog", "To Do", "Reopened"},
}

DEVELOPER_TRANSITIONS = {
    "To Do": {"In Progress", "Blocked"},
    "In Progress": {"In Review", "Blocked"},
    "Blocked": {"In Progress"},
    "Reopened": {"In Progress", "Blocked"},
}

TESTER_TRANSITIONS = {
    "Testing": {"Done", "In Progress", "Reopened", "Blocked"},
    "Blocked": {"Testing"},
    "Done": {"Reopened"},
}


# ---------------------------------------------------------
# COMMON HELPERS
# ---------------------------------------------------------

def _ticket_load_options():
    return (
        selectinload(Ticket.project),
        selectinload(Ticket.sprint),
        selectinload(Ticket.reporter),
        selectinload(Ticket.assignee),
        selectinload(Ticket.tester),
        selectinload(Ticket.completed_by),
        selectinload(Ticket.ticket_labels).selectinload(TicketLabel.label),
    )


def create_ticket_activity(
    db: Session,
    ticket_id: int,
    user_id: int | None,
    activity_type: str,
    description: str,
    activity_metadata: dict | None = None,
) -> None:
    """Add a ticket activity to the current transaction."""
    activity = TicketActivity(
        ticket_id=ticket_id,
        user_id=user_id,
        activity_type=activity_type,
        description=description,
        activity_metadata=activity_metadata,
    )
    db.add(activity)


def get_ticket_or_404(
    db: Session,
    ticket_id: int,
    include_deleted: bool = False,
) -> Ticket:
    statement = (
        select(Ticket)
        .options(*_ticket_load_options())
        .where(Ticket.id == ticket_id)
    )

    if not include_deleted:
        statement = statement.where(Ticket.is_deleted.is_(False))

    ticket = db.scalar(statement)

    if not ticket:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found",
        )

    return ticket


def get_project_or_404(
    db: Session,
    project_id: int,
) -> Project:
    project = db.get(Project, project_id)

    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found",
        )

    return project


def get_user_role(current_user: User) -> str:
    if not current_user.role:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User role is not configured",
        )

    return current_user.role.name.strip().lower()


def is_project_archived(project: Project) -> bool:
    return project.status == "Archived"


def is_active_project_member(
    db: Session,
    project_id: int,
    user_id: int,
) -> bool:
    membership = db.scalar(
        select(ProjectMember.id).where(
            ProjectMember.project_id == project_id,
            ProjectMember.user_id == user_id,
            ProjectMember.left_at.is_(None),
        )
    )
    return membership is not None


def validate_active_user(
    db: Session,
    user_id: int,
    expected_role: str,
    project_id: int,
) -> User:
    user = db.get(User, user_id)

    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Assigned user does not exist or is inactive",
        )

    if not user.role or user.role.name.strip().lower() != expected_role:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Assigned user must have the {expected_role} role",
        )

    if not is_active_project_member(db, project_id, user_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Assigned user must be an active member of this project",
        )

    return user


# ---------------------------------------------------------
# LABEL HELPERS
# ---------------------------------------------------------

def normalize_label_names(label_names: list[str]) -> list[str]:
    normalized: list[str] = []
    seen_lower: set[str] = set()

    for raw in label_names:
        cleaned = raw.strip()
        if not cleaned:
            continue
        if len(cleaned) > 50:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Label names cannot exceed 50 characters",
            )
        lowered = cleaned.lower()
        if lowered not in seen_lower:
            seen_lower.add(lowered)
            normalized.append(cleaned)

    return normalized


def sync_ticket_labels(
    db: Session,
    ticket: Ticket,
    label_names: list[str],
) -> tuple[list[str], list[str]]:
    old_names = [
        link.label.name
        for link in ticket.ticket_labels
        if link.label is not None
    ]

    cleaned_names = normalize_label_names(label_names)

    if not cleaned_names:
        ticket.ticket_labels = []
        return old_names, []

    lower_to_label = {
        label.name.lower(): label
        for label in db.scalars(
            select(Label).where(
                func.lower(Label.name).in_([name.lower() for name in cleaned_names])
            )
        ).all()
    }

    target_labels: list[Label] = []
    for name in cleaned_names:
        existing = lower_to_label.get(name.lower())
        if existing is None:
            existing = Label(name=name)
            db.add(existing)
            db.flush()
            lower_to_label[name.lower()] = existing
        target_labels.append(existing)

    ticket.ticket_labels = [
        TicketLabel(label=label)
        for label in target_labels
    ]

    new_names = [label.name for label in target_labels]
    return old_names, new_names


def get_labels(db: Session) -> list[Label]:
    return list(
        db.scalars(select(Label).order_by(Label.name.asc())).all()
    )


# ---------------------------------------------------------
# PROJECT AND TICKET AUTHORIZATION
# ---------------------------------------------------------

def authorize_ticket_access(
    db: Session,
    ticket: Ticket,
    current_user: User,
) -> Project:
    project = get_project_or_404(db, ticket.project_id)

    authorize_project_access(
        db,
        project,
        current_user,
    )

    return project


def can_manage_tickets(
    current_user: User,
    project: Project,
) -> bool:
    role = get_user_role(current_user)

    if role == "admin":
        return True

    if role == "project manager":
        return project.project_manager_id == current_user.id

    return False


# ---------------------------------------------------------
# PARENT / SUBTASK / EPIC VALIDATION
# ---------------------------------------------------------

def validate_parent_ticket(
    db: Session,
    project_id: int,
    ticket_type: str,
    parent_ticket_id: int | None,
    current_ticket_id: int | None = None,
) -> None:
    if ticket_type == "Epic" and parent_ticket_id is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An Epic cannot have a parent ticket",
        )

    if ticket_type == "Subtask" and parent_ticket_id is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A subtask must have a parent ticket",
        )

    if current_ticket_id is not None:
        child_types = list(
            db.scalars(
                select(Ticket.ticket_type).where(
                    Ticket.parent_ticket_id == current_ticket_id,
                    Ticket.is_deleted.is_(False),
                )
            ).all()
        )
        if child_types:
            if ticket_type == "Subtask":
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Cannot change a ticket with child tickets into a Subtask",
                )
            if any(child_type != "Subtask" for child_type in child_types) and ticket_type != "Epic":
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Tickets with Story/Task children must remain an Epic",
                )

    if parent_ticket_id is None:
        return

    if current_ticket_id == parent_ticket_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A ticket cannot be its own parent",
        )

    parent = get_ticket_or_404(db, parent_ticket_id)

    if parent.project_id != project_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Parent ticket must belong to the same project",
        )

    if ticket_type == "Subtask":
        if parent.ticket_type == "Subtask":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Nested subtasks are not allowed",
            )
    elif ticket_type in EPIC_CHILD_TYPES:
        if parent.ticket_type != "Epic":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"{ticket_type} tickets can only link to an Epic as parent",
            )


# ---------------------------------------------------------
# ASSIGNMENT & DATE VALIDATION
# ---------------------------------------------------------

def validate_ticket_assignments(
    db: Session,
    project_id: int,
    assignee_id: int | None,
    tester_id: int | None,
) -> None:
    if assignee_id is not None:
        validate_active_user(
            db,
            assignee_id,
            "developer",
            project_id,
        )

    if tester_id is not None:
        validate_active_user(
            db,
            tester_id,
            "tester",
            project_id,
        )


def validate_ticket_dates(
    start_date_val: date | None,
    due_date_val: date | None,
) -> None:
    if start_date_val and due_date_val and due_date_val < start_date_val:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Due date cannot be earlier than start date",
        )


def resolve_user_names(
    db: Session,
    user_ids: set[int | None],
) -> dict[int, str]:
    clean_ids = {uid for uid in user_ids if uid is not None}
    if not clean_ids:
        return {}

    rows = db.execute(
        select(User.id, User.full_name).where(User.id.in_(clean_ids))
    ).all()
    return {uid: full_name for uid, full_name in rows}


# ---------------------------------------------------------
# CREATE TICKET
# ---------------------------------------------------------

def create_ticket(
    db: Session,
    ticket_data: TicketCreate,
    current_user: User,
) -> Ticket:
    project = get_project_or_404(
        db,
        ticket_data.project_id,
    )

    if is_project_archived(project):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot create tickets in an archived project",
        )

    role = get_user_role(current_user)

    if can_manage_tickets(current_user, project):
        pass
    elif role in {"developer", "tester"}:
        authorize_project_access(db, project, current_user)

        membership = db.scalar(
            select(ProjectMember).where(
                ProjectMember.project_id == project.id,
                ProjectMember.user_id == current_user.id,
                ProjectMember.left_at.is_(None),
            )
        )
        if not membership or not membership.can_create_tickets:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your Project Manager has not granted you permission to create tickets in this project",
            )

        if role == "developer" and ticket_data.ticket_type == "Epic":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Developers cannot create Epic tickets",
            )

        if role == "tester" and ticket_data.ticket_type != "Bug":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Testers can only report Bug tickets",
            )

        if ticket_data.assignee_id is not None or ticket_data.tester_id is not None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Admins and Project Managers can assign tickets",
            )

        if ticket_data.status not in {"Backlog", "To Do"}:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="New tickets reported by Developers or Testers must start in Backlog or To Do",
            )
    else:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to create tickets in this project",
        )

    validate_ticket_dates(
        ticket_data.start_date,
        ticket_data.due_date,
    )

    validate_ticket_assignments(
        db,
        project.id,
        ticket_data.assignee_id,
        ticket_data.tester_id,
    )

    validate_parent_ticket(
        db,
        project.id,
        ticket_data.ticket_type,
        ticket_data.parent_ticket_id,
    )

    if ticket_data.sprint_id is not None:
        if not can_manage_tickets(current_user, project):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Admins and Project Managers can assign tickets to sprints",
            )
        sprint = db.get(Sprint, ticket_data.sprint_id)
        if not sprint:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Sprint not found",
            )
        if sprint.project_id != project.id or sprint.status == "Completed":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Ticket sprint must belong to the same project and not be Completed",
            )

    completed_at = None
    completed_by_id = None
    if ticket_data.status == "Done":
        completed_at = datetime.now(timezone.utc)
        completed_by_id = current_user.id

    ticket = Ticket(
        project_id=project.id,
        title=ticket_data.title.strip(),
        description=ticket_data.description,
        ticket_type=ticket_data.ticket_type,
        status=ticket_data.status,
        priority=ticket_data.priority,
        reporter_id=current_user.id,
        assignee_id=ticket_data.assignee_id,
        tester_id=ticket_data.tester_id,
        parent_ticket_id=ticket_data.parent_ticket_id,
        sprint_id=ticket_data.sprint_id,
        start_date=ticket_data.start_date,
        due_date=ticket_data.due_date,
        estimated_effort=ticket_data.estimated_effort,
        completed_at=completed_at,
        completed_by_id=completed_by_id,
    )

    try:
        db.add(ticket)
        db.flush()

        _, created_labels = sync_ticket_labels(
            db,
            ticket,
            ticket_data.labels,
        )

        if ticket.assignee_id is not None or ticket.tester_id is not None:
            db.add(
                TicketAssignmentHistory(
                    ticket_id=ticket.id,
                    old_assignee_id=None,
                    new_assignee_id=ticket.assignee_id,
                    old_tester_id=None,
                    new_tester_id=ticket.tester_id,
                    changed_by_id=current_user.id,
                )
            )

        create_ticket_activity(
            db=db,
            ticket_id=ticket.id,
            user_id=current_user.id,
            activity_type="TICKET_CREATED",
            description=f"Created ticket {project.key}-{ticket.id}: {ticket.title}",
            activity_metadata={
                "ticket_key": f"{project.key}-{ticket.id}",
                "title": ticket.title,
                "ticket_type": ticket.ticket_type,
                "initial_status": ticket.status,
                "priority": ticket.priority,
                "labels": created_labels,
            },
        )

        ticket_key = f"{project.key}-{ticket.id}"
        if ticket.assignee_id is not None:
            create_notifications_for_users(
                db=db,
                recipient_ids=[ticket.assignee_id],
                notification_type="TICKET_ASSIGNED",
                title=f"Assigned: {ticket_key}",
                message=f"{current_user.full_name} assigned you to {ticket_key} ({ticket.title}).",
                actor_id=current_user.id,
                project_id=project.id,
                ticket_id=ticket.id,
            )

        if ticket.tester_id is not None:
            create_notifications_for_users(
                db=db,
                recipient_ids=[ticket.tester_id],
                notification_type="TICKET_ASSIGNED",
                title=f"QA Assigned: {ticket_key}",
                message=f"{current_user.full_name} assigned you as tester for {ticket_key} ({ticket.title}).",
                actor_id=current_user.id,
                project_id=project.id,
                ticket_id=ticket.id,
            )

        db.commit()
        return get_ticket_or_404(db, ticket.id)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unable to create ticket because of a data conflict",
        )

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Database error while creating ticket",
        )


# ---------------------------------------------------------
# LIST TICKETS (SEARCH, MULTI-FILTER & SORTING)
# ---------------------------------------------------------

def get_tickets(
    db: Session,
    current_user: User,
    project_id: int | None = None,
    search: str | None = None,
    statuses: list[str] | None = None,
    priorities: list[str] | None = None,
    ticket_types: list[str] | None = None,
    assignee_id: int | None = None,
    unassigned: bool | None = None,
    reporter_id: int | None = None,
    tester_id: int | None = None,
    team_id: int | None = None,
    sprint_id: int | None = None,
    backlog_only: bool | None = None,
    labels: list[str] | None = None,
    due_date_from: date | None = None,
    due_date_to: date | None = None,
    created_from: date | None = None,
    created_to: date | None = None,
    overdue: bool | None = None,
    include_deleted: bool = False,
    sort_by: str = "created_at",
    sort_order: str = "desc",
    page: int = 1,
    page_size: int = 20,
):
    if page < 1 or page_size < 1 or page_size > 100:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid pagination values",
        )

    role = get_user_role(current_user)

    query = (
        select(Ticket)
        .options(*_ticket_load_options())
        .join(Project, Ticket.project_id == Project.id)
        .where(Project.status != "Archived")
    )

    if not (include_deleted and role in {"admin", "project manager"}):
        query = query.where(Ticket.is_deleted.is_(False))

    if role == "admin":
        pass
    elif role == "project manager":
        query = query.where(
            Project.project_manager_id == current_user.id
        )
    elif role in {"developer", "tester"}:
        query = (
            query
            .join(
                ProjectMember,
                ProjectMember.project_id == Project.id,
            )
            .where(
                ProjectMember.user_id == current_user.id,
                ProjectMember.left_at.is_(None),
            )
        )
    else:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to view tickets",
        )

    if project_id is not None:
        query = query.where(Ticket.project_id == project_id)

    if team_id is not None:
        query = query.where(Project.team_id == team_id)

    if backlog_only is True:
        query = query.where(Ticket.sprint_id.is_(None))
    elif sprint_id is not None:
        query = query.where(Ticket.sprint_id == sprint_id)

    if search and search.strip():
        pattern = f"%{search.strip()}%"
        ticket_key_expr = func.concat(Project.key, "-", cast(Ticket.id, String))
        query = query.where(
            or_(
                Ticket.title.ilike(pattern),
                Ticket.description.ilike(pattern),
                ticket_key_expr.ilike(pattern),
            )
        )

    if statuses:
        query = query.where(Ticket.status.in_(statuses))

    if priorities:
        query = query.where(Ticket.priority.in_(priorities))

    if ticket_types:
        query = query.where(Ticket.ticket_type.in_(ticket_types))

    if unassigned is True:
        query = query.where(Ticket.assignee_id.is_(None))
    elif assignee_id is not None:
        query = query.where(Ticket.assignee_id == assignee_id)

    if reporter_id is not None:
        query = query.where(Ticket.reporter_id == reporter_id)

    if tester_id is not None:
        query = query.where(Ticket.tester_id == tester_id)

    if labels:
        cleaned_labels = [lbl.strip().lower() for lbl in labels if lbl.strip()]
        if cleaned_labels:
            label_exists = (
                select(TicketLabel.id)
                .join(Label, TicketLabel.label_id == Label.id)
                .where(
                    TicketLabel.ticket_id == Ticket.id,
                    func.lower(Label.name).in_(cleaned_labels),
                )
                .exists()
            )
            query = query.where(label_exists)

    if due_date_from is not None:
        query = query.where(Ticket.due_date >= due_date_from)

    if due_date_to is not None:
        query = query.where(Ticket.due_date <= due_date_to)

    if created_from is not None:
        query = query.where(func.date(Ticket.created_at) >= created_from)

    if created_to is not None:
        query = query.where(func.date(Ticket.created_at) <= created_to)

    if overdue is True:
        query = query.where(
            Ticket.due_date.is_not(None),
            Ticket.due_date < date.today(),
            Ticket.status.notin_(["Done", "Cancelled"]),
        )
    elif overdue is False:
        query = query.where(
            or_(
                Ticket.due_date.is_(None),
                Ticket.due_date >= date.today(),
                Ticket.status.in_(["Done", "Cancelled"]),
            )
        )

    priority_rank = case(
        (Ticket.priority == "Critical", 4),
        (Ticket.priority == "High", 3),
        (Ticket.priority == "Medium", 2),
        (Ticket.priority == "Low", 1),
        else_=0,
    )

    sort_columns = {
        "created_at": Ticket.created_at,
        "updated_at": Ticket.updated_at,
        "due_date": Ticket.due_date,
        "priority": priority_rank,
    }
    sort_expr = sort_columns.get(sort_by, Ticket.created_at)

    if sort_by == "due_date":
        order_clause = (
            sort_expr.asc().nullslast()
            if sort_order == "asc"
            else sort_expr.desc().nullslast()
        )
    else:
        order_clause = (
            sort_expr.asc() if sort_order == "asc" else sort_expr.desc()
        )

    count_query = select(func.count()).select_from(
        query.order_by(None).subquery()
    )
    total = db.scalar(count_query) or 0

    tickets = db.scalars(
        query
        .order_by(order_clause, Ticket.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).unique().all()

    if tickets:
        ticket_ids = [ticket.id for ticket in tickets]
        comment_counts = dict(
            db.execute(
                select(TicketComment.ticket_id, func.count(TicketComment.id))
                .where(TicketComment.ticket_id.in_(ticket_ids))
                .group_by(TicketComment.ticket_id)
            ).all()
        )
        attachment_counts = dict(
            db.execute(
                select(TicketAttachment.ticket_id, func.count(TicketAttachment.id))
                .where(
                    TicketAttachment.ticket_id.in_(ticket_ids),
                    TicketAttachment.is_deleted.is_(False),
                )
                .group_by(TicketAttachment.ticket_id)
            ).all()
        )
        for ticket in tickets:
            ticket.comments_count = int(comment_counts.get(ticket.id, 0))
            ticket.attachments_count = int(attachment_counts.get(ticket.id, 0))

    total_pages = (total + page_size - 1) // page_size

    return {
        "items": tickets,
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
    }


# ---------------------------------------------------------
# GET SINGLE TICKET
# ---------------------------------------------------------

def get_ticket(
    db: Session,
    ticket_id: int,
    current_user: User,
) -> Ticket:
    ticket = get_ticket_or_404(db, ticket_id)

    authorize_ticket_access(
        db,
        ticket,
        current_user,
    )

    return ticket


# ---------------------------------------------------------
# STATUS TRANSITION VALIDATION
# ---------------------------------------------------------

def validate_status_transition(
    current_status: str,
    new_status: str,
    role: str,
) -> None:
    if current_status == new_status:
        return

    transition_map = {
        "admin": ADMIN_TRANSITIONS,
        "project manager": PROJECT_MANAGER_TRANSITIONS,
        "developer": DEVELOPER_TRANSITIONS,
        "tester": TESTER_TRANSITIONS,
    }.get(role, {})

    allowed = transition_map.get(current_status, set())

    if new_status not in allowed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"{role.title()} cannot transition ticket from '{current_status}' to '{new_status}'",
        )


# ---------------------------------------------------------
# UPDATE TICKET
# ---------------------------------------------------------

def update_ticket(
    db: Session,
    ticket_id: int,
    ticket_data: TicketUpdate,
    current_user: User,
) -> Ticket:
    ticket = get_ticket_or_404(db, ticket_id)

    project = authorize_ticket_access(
        db,
        ticket,
        current_user,
    )

    role = get_user_role(current_user)

    update_data = ticket_data.model_dump(
        exclude_unset=True,
    )

    if not update_data:
        return ticket

    if is_project_archived(project):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tickets in archived projects cannot be updated",
        )

    if can_manage_tickets(current_user, project):
        if "status" in update_data and update_data["status"] is not None:
            validate_status_transition(
                ticket.status,
                update_data["status"],
                role,
            )

        if "title" in update_data:
            if update_data["title"] is None or not update_data["title"].strip():
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Ticket title cannot be empty",
                )
            update_data["title"] = update_data["title"].strip()

        new_assignee_id = update_data.get(
            "assignee_id",
            ticket.assignee_id,
        )
        new_tester_id = update_data.get(
            "tester_id",
            ticket.tester_id,
        )

        validate_ticket_assignments(
            db,
            project.id,
            new_assignee_id,
            new_tester_id,
        )

        new_type = update_data.get(
            "ticket_type",
            ticket.ticket_type,
        )
        new_parent_id = update_data.get(
            "parent_ticket_id",
            ticket.parent_ticket_id,
        )

        validate_parent_ticket(
            db,
            project.id,
            new_type,
            new_parent_id,
            current_ticket_id=ticket.id,
        )

        if "sprint_id" in update_data and update_data["sprint_id"] is not None:
            sprint = db.get(Sprint, update_data["sprint_id"])
            if not sprint:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Sprint not found",
                )
            if sprint.project_id != project.id or sprint.status == "Completed":
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Ticket sprint must belong to the same project and not be Completed",
                )

        effective_start_date = update_data.get("start_date", ticket.start_date)
        effective_due_date = update_data.get("due_date", ticket.due_date)
        validate_ticket_dates(effective_start_date, effective_due_date)

    elif role == "developer":
        if ticket.assignee_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only update tickets assigned to you",
            )

        allowed_fields = {"status"}
        if not set(update_data.keys()).issubset(allowed_fields):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Developers can only update ticket status",
            )

        if "status" in update_data and update_data["status"] is not None:
            validate_status_transition(
                ticket.status,
                update_data["status"],
                role,
            )

    elif role == "tester":
        if ticket.tester_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only update tickets assigned to you for testing",
            )

        allowed_fields = {"status"}
        if not set(update_data.keys()).issubset(allowed_fields):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Testers can only update ticket status",
            )

        if "status" in update_data and update_data["status"] is not None:
            validate_status_transition(
                ticket.status,
                update_data["status"],
                role,
            )

    else:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to update this ticket",
        )

    # Capture old state for history & activity tracking
    old_status = ticket.status
    new_status = update_data.get("status", old_status)
    status_changed = "status" in update_data and new_status != old_status

    old_assignee_id = ticket.assignee_id
    old_tester_id = ticket.tester_id
    new_assignee_id = update_data.get("assignee_id", old_assignee_id)
    new_tester_id = update_data.get("tester_id", old_tester_id)
    assignee_changed = new_assignee_id != old_assignee_id
    tester_changed = new_tester_id != old_tester_id
    assignment_changed = assignee_changed or tester_changed

    old_title = ticket.title
    old_description = ticket.description
    old_priority = ticket.priority
    old_start_date = ticket.start_date
    old_due_date = ticket.due_date
    old_estimated_effort = ticket.estimated_effort
    old_ticket_type = ticket.ticket_type
    old_parent_ticket_id = ticket.parent_ticket_id

    labels_payload = update_data.pop("labels", None)

    for field, value in update_data.items():
        setattr(ticket, field, value)

    # Completion tracking
    now_utc = datetime.now(timezone.utc)
    if status_changed and new_status == "Done":
        ticket.completed_at = now_utc
        ticket.completed_by_id = current_user.id
    elif status_changed and old_status == "Done" and new_status != "Done":
        ticket.completed_at = None
        ticket.completed_by_id = None

    try:
        if labels_payload is not None:
            old_labels, new_labels = sync_ticket_labels(db, ticket, labels_payload)
            if old_labels != new_labels:
                create_ticket_activity(
                    db=db,
                    ticket_id=ticket.id,
                    user_id=current_user.id,
                    activity_type="LABELS_UPDATED",
                    description="Updated ticket labels",
                    activity_metadata={
                        "old_labels": old_labels,
                        "new_labels": new_labels,
                    },
                )

        if "title" in update_data and update_data["title"] != old_title:
            create_ticket_activity(
                db=db,
                ticket_id=ticket.id,
                user_id=current_user.id,
                activity_type="TITLE_UPDATED",
                description=f"Updated title from '{old_title}' to '{ticket.title}'",
                activity_metadata={
                    "old_title": old_title,
                    "new_title": ticket.title,
                },
            )

        if "description" in update_data and update_data["description"] != old_description:
            create_ticket_activity(
                db=db,
                ticket_id=ticket.id,
                user_id=current_user.id,
                activity_type="DESCRIPTION_UPDATED",
                description="Updated ticket description",
                activity_metadata={
                    "old_description": old_description,
                    "new_description": ticket.description,
                },
            )

        if "priority" in update_data and update_data["priority"] != old_priority:
            create_ticket_activity(
                db=db,
                ticket_id=ticket.id,
                user_id=current_user.id,
                activity_type="PRIORITY_CHANGED",
                description=f"Changed priority from '{old_priority}' to '{ticket.priority}'",
                activity_metadata={
                    "old_priority": old_priority,
                    "new_priority": ticket.priority,
                },
            )

        if "start_date" in update_data and update_data["start_date"] != old_start_date:
            create_ticket_activity(
                db=db,
                ticket_id=ticket.id,
                user_id=current_user.id,
                activity_type="START_DATE_CHANGED",
                description=(
                    f"Changed start date from '{old_start_date or 'Not set'}' "
                    f"to '{ticket.start_date or 'Not set'}'"
                ),
                activity_metadata={
                    "old_start_date": old_start_date.isoformat() if old_start_date else None,
                    "new_start_date": ticket.start_date.isoformat() if ticket.start_date else None,
                },
            )

        if "due_date" in update_data and update_data["due_date"] != old_due_date:
            create_ticket_activity(
                db=db,
                ticket_id=ticket.id,
                user_id=current_user.id,
                activity_type="DUE_DATE_CHANGED",
                description=(
                    f"Changed due date from '{old_due_date or 'Not set'}' "
                    f"to '{ticket.due_date or 'Not set'}'"
                ),
                activity_metadata={
                    "old_due_date": old_due_date.isoformat() if old_due_date else None,
                    "new_due_date": ticket.due_date.isoformat() if ticket.due_date else None,
                },
            )

        if (
            "estimated_effort" in update_data
            and update_data["estimated_effort"] != old_estimated_effort
        ):
            create_ticket_activity(
                db=db,
                ticket_id=ticket.id,
                user_id=current_user.id,
                activity_type="ESTIMATED_EFFORT_CHANGED",
                description=(
                    f"Changed estimated effort from '{old_estimated_effort}' "
                    f"to '{ticket.estimated_effort}'"
                ),
                activity_metadata={
                    "old_estimated_effort": old_estimated_effort,
                    "new_estimated_effort": ticket.estimated_effort,
                },
            )

        if "ticket_type" in update_data and update_data["ticket_type"] != old_ticket_type:
            create_ticket_activity(
                db=db,
                ticket_id=ticket.id,
                user_id=current_user.id,
                activity_type="TYPE_CHANGED",
                description=f"Changed type from '{old_ticket_type}' to '{ticket.ticket_type}'",
                activity_metadata={
                    "old_ticket_type": old_ticket_type,
                    "new_ticket_type": ticket.ticket_type,
                },
            )

        if (
            "parent_ticket_id" in update_data
            and update_data["parent_ticket_id"] != old_parent_ticket_id
        ):
            create_ticket_activity(
                db=db,
                ticket_id=ticket.id,
                user_id=current_user.id,
                activity_type="PARENT_CHANGED",
                description="Updated parent ticket link",
                activity_metadata={
                    "old_parent_ticket_id": old_parent_ticket_id,
                    "new_parent_ticket_id": ticket.parent_ticket_id,
                },
            )

        if status_changed:
            db.add(
                TicketStatusHistory(
                    ticket_id=ticket.id,
                    old_status=old_status,
                    new_status=new_status,
                    changed_by_id=current_user.id,
                )
            )
            create_ticket_activity(
                db=db,
                ticket_id=ticket.id,
                user_id=current_user.id,
                activity_type="STATUS_CHANGED",
                description=f"Changed status from '{old_status}' to '{new_status}'",
                activity_metadata={
                    "old_status": old_status,
                    "new_status": new_status,
                },
            )

            if new_status == "Done":
                create_ticket_activity(
                    db=db,
                    ticket_id=ticket.id,
                    user_id=current_user.id,
                    activity_type="TICKET_COMPLETED",
                    description=f"Completed ticket {project.key}-{ticket.id}",
                    activity_metadata={
                        "completed_by_id": current_user.id,
                        "completed_at": now_utc.isoformat(),
                    },
                )

        if assignment_changed:
            db.add(
                TicketAssignmentHistory(
                    ticket_id=ticket.id,
                    old_assignee_id=old_assignee_id,
                    new_assignee_id=new_assignee_id,
                    old_tester_id=old_tester_id,
                    new_tester_id=new_tester_id,
                    changed_by_id=current_user.id,
                )
            )

            user_names = resolve_user_names(
                db,
                {old_assignee_id, new_assignee_id, old_tester_id, new_tester_id},
            )

            if assignee_changed:
                old_name = user_names.get(old_assignee_id, "Unassigned") if old_assignee_id else "Unassigned"
                new_name = user_names.get(new_assignee_id, "Unassigned") if new_assignee_id else "Unassigned"
                create_ticket_activity(
                    db=db,
                    ticket_id=ticket.id,
                    user_id=current_user.id,
                    activity_type="ASSIGNEE_CHANGED",
                    description=f"Changed developer assignment from '{old_name}' to '{new_name}'",
                    activity_metadata={
                        "old_assignee_id": old_assignee_id,
                        "old_assignee_name": old_name,
                        "new_assignee_id": new_assignee_id,
                        "new_assignee_name": new_name,
                    },
                )

            if tester_changed:
                old_name = user_names.get(old_tester_id, "Unassigned") if old_tester_id else "Unassigned"
                new_name = user_names.get(new_tester_id, "Unassigned") if new_tester_id else "Unassigned"
                create_ticket_activity(
                    db=db,
                    ticket_id=ticket.id,
                    user_id=current_user.id,
                    activity_type="TESTER_CHANGED",
                    description=f"Changed tester assignment from '{old_name}' to '{new_name}'",
                    activity_metadata={
                        "old_tester_id": old_tester_id,
                        "old_tester_name": old_name,
                        "new_tester_id": new_tester_id,
                        "new_tester_name": new_name,
                    },
                )

        ticket_key = f"{project.key}-{ticket.id}"
        if assignee_changed and new_assignee_id is not None:
            notif_type = (
                "TICKET_REASSIGNED"
                if old_assignee_id is not None
                else "TICKET_ASSIGNED"
            )
            create_notifications_for_users(
                db=db,
                recipient_ids=[new_assignee_id],
                notification_type=notif_type,
                title=f"Assigned: {ticket_key}",
                message=f"{current_user.full_name} assigned you to {ticket_key} ({ticket.title}).",
                actor_id=current_user.id,
                project_id=project.id,
                ticket_id=ticket.id,
            )

        if tester_changed and new_tester_id is not None:
            notif_type = (
                "TICKET_REASSIGNED"
                if old_tester_id is not None
                else "TICKET_ASSIGNED"
            )
            create_notifications_for_users(
                db=db,
                recipient_ids=[new_tester_id],
                notification_type=notif_type,
                title=f"QA Assigned: {ticket_key}",
                message=f"{current_user.full_name} assigned you as tester for {ticket_key} ({ticket.title}).",
                actor_id=current_user.id,
                project_id=project.id,
                ticket_id=ticket.id,
            )

        if "priority" in update_data and update_data["priority"] != old_priority:
            create_notifications_for_users(
                db=db,
                recipient_ids=[
                    ticket.assignee_id,
                    ticket.tester_id,
                    ticket.reporter_id,
                    project.project_manager_id,
                ],
                notification_type="TICKET_PRIORITY_CHANGED",
                title=f"Priority Updated: {ticket_key}",
                message=f"{current_user.full_name} changed {ticket_key} priority from {old_priority} to {ticket.priority}.",
                actor_id=current_user.id,
                project_id=project.id,
                ticket_id=ticket.id,
            )

        if status_changed:
            if new_status == "In Review":
                s_type = "REVIEW_REQUESTED"
                s_recipients = [project.project_manager_id, ticket.tester_id]
                s_title = f"Review Requested: {ticket_key}"
            elif new_status == "Testing":
                s_type = "TESTING_REQUESTED"
                s_recipients = [ticket.tester_id, project.project_manager_id]
                s_title = f"Ready for QA: {ticket_key}"
            elif new_status == "Reopened":
                s_type = "TICKET_REOPENED"
                s_recipients = [
                    ticket.assignee_id,
                    ticket.reporter_id,
                    project.project_manager_id,
                ]
                s_title = f"Ticket Reopened: {ticket_key}"
            elif new_status == "Done":
                s_type = "TICKET_COMPLETED"
                s_recipients = [
                    ticket.reporter_id,
                    ticket.assignee_id,
                    project.project_manager_id,
                ]
                s_title = f"Ticket Completed: {ticket_key}"
            else:
                s_type = "TICKET_STATUS_CHANGED"
                s_recipients = [
                    ticket.assignee_id,
                    ticket.tester_id,
                    ticket.reporter_id,
                    project.project_manager_id,
                ]
                s_title = f"Status Updated: {ticket_key}"

            create_notifications_for_users(
                db=db,
                recipient_ids=s_recipients,
                notification_type=s_type,
                title=s_title,
                message=f"{current_user.full_name} moved {ticket_key} from {old_status} to {new_status}.",
                actor_id=current_user.id,
                project_id=project.id,
                ticket_id=ticket.id,
            )

        db.commit()
        return get_ticket_or_404(db, ticket.id)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unable to update ticket because of a data conflict",
        )

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Database error while updating ticket",
        )


# ---------------------------------------------------------
# SOFT DELETE & RESTORE TICKET
# ---------------------------------------------------------

def soft_delete_ticket(
    db: Session,
    ticket_id: int,
    current_user: User,
) -> dict:
    ticket = get_ticket_or_404(db, ticket_id)

    project = authorize_ticket_access(db, ticket, current_user)

    if not can_manage_tickets(current_user, project):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to delete tickets",
        )

    if is_project_archived(project):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tickets in archived projects cannot be deleted",
        )

    deleted_at = datetime.now(timezone.utc)
    ticket_key = ticket.ticket_key

    try:
        ticket.is_deleted = True
        ticket.deleted_at = deleted_at
        ticket.deleted_by_id = current_user.id

        create_ticket_activity(
            db=db,
            ticket_id=ticket.id,
            user_id=current_user.id,
            activity_type="TICKET_DELETED",
            description=f"Soft-deleted ticket {ticket_key}",
            activity_metadata={
                "ticket_key": ticket_key,
                "deleted_at": deleted_at.isoformat(),
            },
        )

        db.commit()

        return {
            "message": "Ticket deleted successfully",
            "ticket_id": ticket.id,
            "ticket_key": ticket_key,
            "deleted_at": deleted_at,
        }

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Database error while deleting ticket",
        )


def restore_ticket(
    db: Session,
    ticket_id: int,
    current_user: User,
) -> Ticket:
    ticket = get_ticket_or_404(db, ticket_id, include_deleted=True)

    project = authorize_ticket_access(db, ticket, current_user)

    if not can_manage_tickets(current_user, project):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to restore tickets",
        )

    if not ticket.is_deleted:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ticket is not deleted",
        )

    if is_project_archived(project):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot restore a ticket inside an archived project",
        )

    try:
        ticket.is_deleted = False
        ticket.deleted_at = None
        ticket.deleted_by_id = None

        create_ticket_activity(
            db=db,
            ticket_id=ticket.id,
            user_id=current_user.id,
            activity_type="TICKET_RESTORED",
            description=f"Restored ticket {ticket.ticket_key}",
            activity_metadata={
                "ticket_key": ticket.ticket_key,
            },
        )

        db.commit()
        return get_ticket_or_404(db, ticket.id)

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Database error while restoring ticket",
        )


# ---------------------------------------------------------
# GET TICKET STATUS HISTORY
# ---------------------------------------------------------

def get_ticket_status_history(
    db: Session,
    ticket_id: int,
    current_user: User,
):
    ticket = get_ticket_or_404(db, ticket_id)

    authorize_ticket_access(
        db,
        ticket,
        current_user,
    )

    history_records = db.execute(
        select(
            TicketStatusHistory,
            User.full_name,
            User.email,
        )
        .join(
            User,
            TicketStatusHistory.changed_by_id == User.id,
        )
        .where(TicketStatusHistory.ticket_id == ticket_id)
        .order_by(
            TicketStatusHistory.changed_at.asc(),
            TicketStatusHistory.id.asc(),
        )
    ).all()

    items = [
        {
            "id": history.id,
            "ticket_id": history.ticket_id,
            "old_status": history.old_status,
            "new_status": history.new_status,
            "changed_by_id": history.changed_by_id,
            "changed_by_name": user_name,
            "changed_by_email": user_email,
            "changed_at": history.changed_at,
        }
        for history, user_name, user_email in history_records
    ]

    return {
        "items": items,
        "total": len(items),
    }


# ---------------------------------------------------------
# GET TICKET ASSIGNMENT HISTORY (BATCHED, NO N+1)
# ---------------------------------------------------------

def get_ticket_assignment_history(
    db: Session,
    ticket_id: int,
    current_user: User,
):
    ticket = get_ticket_or_404(db, ticket_id)

    authorize_ticket_access(
        db,
        ticket,
        current_user,
    )

    history_records = db.execute(
        select(
            TicketAssignmentHistory,
            User.full_name.label("changed_by_name"),
            User.email.label("changed_by_email"),
        )
        .join(
            User,
            TicketAssignmentHistory.changed_by_id == User.id,
        )
        .where(TicketAssignmentHistory.ticket_id == ticket_id)
        .order_by(
            TicketAssignmentHistory.changed_at.asc(),
            TicketAssignmentHistory.id.asc(),
        )
    ).all()

    referenced_user_ids: set[int | None] = set()
    for history, _, _ in history_records:
        referenced_user_ids.update(
            {
                history.old_assignee_id,
                history.new_assignee_id,
                history.old_tester_id,
                history.new_tester_id,
            }
        )

    user_names = resolve_user_names(db, referenced_user_ids)

    items = []
    for history, changed_by_name, changed_by_email in history_records:
        items.append({
            "id": history.id,
            "ticket_id": history.ticket_id,
            "old_assignee_id": history.old_assignee_id,
            "old_assignee_name": (
                user_names.get(history.old_assignee_id)
                if history.old_assignee_id is not None
                else None
            ),
            "new_assignee_id": history.new_assignee_id,
            "new_assignee_name": (
                user_names.get(history.new_assignee_id)
                if history.new_assignee_id is not None
                else None
            ),
            "old_tester_id": history.old_tester_id,
            "old_tester_name": (
                user_names.get(history.old_tester_id)
                if history.old_tester_id is not None
                else None
            ),
            "new_tester_id": history.new_tester_id,
            "new_tester_name": (
                user_names.get(history.new_tester_id)
                if history.new_tester_id is not None
                else None
            ),
            "changed_by_id": history.changed_by_id,
            "changed_by_name": changed_by_name,
            "changed_by_email": changed_by_email,
            "changed_at": history.changed_at,
        })

    return {
        "items": items,
        "total": len(items),
    }
