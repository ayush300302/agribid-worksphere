
from fastapi import HTTPException, status
from sqlalchemy import select, func
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from app.models.ticket import Ticket
from app.models.ticket_status_history import TicketStatusHistory
from app.models.project import Project
from app.models.project_member import ProjectMember
from app.models.user import User

from app.schemas.ticket import TicketCreate, TicketUpdate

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

DEVELOPER_TRANSITIONS = {
    "To Do": {"In Progress"},
    "In Progress": {"In Review", "Blocked"},
    "Blocked": {"In Progress"},
    "Reopened": {"In Progress"},
}

# The owning Project Manager controls ticket readiness
# and performs the review for their project.

PROJECT_MANAGER_TRANSITIONS = {
    "Backlog": {"To Do"},
    "In Review": {"Testing", "In Progress"},
}

TESTER_TRANSITIONS = {
    "Testing": {"Done", "In Progress", "Reopened", "Blocked"},
    "Blocked": {"Testing"},
}


# ---------------------------------------------------------
# COMMON HELPERS
# ---------------------------------------------------------

def get_ticket_or_404(
    db: Session,
    ticket_id: int,
) -> Ticket:
    ticket = db.get(Ticket, ticket_id)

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

    membership = db.scalar(
        select(ProjectMember).where(
            ProjectMember.project_id == project_id,
            ProjectMember.user_id == user_id,
            ProjectMember.left_at.is_(None),
        )
    )

    if not membership:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Assigned user must be an active member of this project",
        )

    return user


# ---------------------------------------------------------
# PROJECT AND TICKET AUTHORIZATION
# ---------------------------------------------------------

def authorize_ticket_access(
    db: Session,
    ticket: Ticket,
    current_user: User,
):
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
# PARENT / SUBTASK VALIDATION
# ---------------------------------------------------------

def validate_parent_ticket(
    db: Session,
    project_id: int,
    ticket_type: str,
    parent_ticket_id: int | None,
    current_ticket_id: int | None = None,
):
    if ticket_type == "Subtask" and parent_ticket_id is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A subtask must have a parent ticket",
        )

    if ticket_type != "Subtask" and parent_ticket_id is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only subtasks can have a parent ticket",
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

    if parent.ticket_type == "Subtask":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Nested subtasks are not allowed",
        )


# ---------------------------------------------------------
# ASSIGNMENT VALIDATION
# ---------------------------------------------------------

def validate_ticket_assignments(
    db: Session,
    project_id: int,
    assignee_id: int | None,
    tester_id: int | None,
):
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


# ---------------------------------------------------------
# CREATE TICKET
# ---------------------------------------------------------

def create_ticket(
    db: Session,
    ticket_data: TicketCreate,
    current_user: User,
):
    project = get_project_or_404(
        db,
        ticket_data.project_id,
    )

    if is_project_archived(project):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot create tickets in an archived project",
        )

    if not can_manage_tickets(current_user, project):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to create tickets in this project",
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
        due_date=ticket_data.due_date,
    )

    try:
        db.add(ticket)
        db.commit()
        db.refresh(ticket)

        return ticket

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
# LIST TICKETS
# ---------------------------------------------------------

def get_tickets(
    db: Session,
    current_user: User,
    project_id: int | None = None,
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
        .join(Project, Ticket.project_id == Project.id)
        .where(Project.status != "Archived")
    )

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
        query = query.where(
            Ticket.project_id == project_id
        )

    count_query = select(func.count()).select_from(
        query.order_by(None).subquery()
    )

    total = db.scalar(count_query) or 0

    tickets = db.scalars(
        query
        .order_by(Ticket.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).unique().all()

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
):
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
):
    if current_status == new_status:
        return

    if role == "developer":
        allowed = DEVELOPER_TRANSITIONS.get(
            current_status,
            set(),
        )

    elif role == "project manager":
        allowed = PROJECT_MANAGER_TRANSITIONS.get(
            current_status,
            set(),
        )

    elif role == "tester":
        allowed = TESTER_TRANSITIONS.get(
            current_status,
            set(),
        )

    else:
        allowed = set()

    if new_status not in allowed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"{role.title()} cannot perform this status transition",
        )


# ---------------------------------------------------------
# UPDATE TICKET
# ---------------------------------------------------------

def update_ticket(
    db: Session,
    ticket_id: int,
    ticket_data: TicketUpdate,
    current_user: User,
):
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

    # -----------------------------------------------------
    # ADMIN AND OWNING PROJECT MANAGER
    # -----------------------------------------------------

    if can_manage_tickets(current_user, project):

        if "status" in update_data:

            if role == "admin":
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Only the owning Project Manager can review tickets",
                )

            validate_status_transition(
                ticket.status,
                update_data["status"],
                role,
            )

        if "title" in update_data and update_data["title"] is not None:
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

    # -----------------------------------------------------
    # DEVELOPER
    # -----------------------------------------------------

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

        if "status" in update_data:
            validate_status_transition(
                ticket.status,
                update_data["status"],
                role,
            )

    # -----------------------------------------------------
    # TESTER
    # -----------------------------------------------------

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

        if "status" in update_data:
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

    # -----------------------------------------------------
    # CAPTURE STATUS CHANGE
    # -----------------------------------------------------

    old_status = ticket.status

    new_status = update_data.get("status")

    status_changed = (
        "status" in update_data
        and new_status != old_status
    )

    # -----------------------------------------------------
    # APPLY UPDATES
    # -----------------------------------------------------

    for field, value in update_data.items():
        setattr(ticket, field, value)

    try:
        # Create history only when the status actually changes.
        if status_changed:
            history = TicketStatusHistory(
                ticket_id=ticket.id,
                old_status=old_status,
                new_status=new_status,
                changed_by_id=current_user.id,
            )

            db.add(history)

        # Ticket update and history record are committed
        # together in one database transaction.
        db.commit()

        db.refresh(ticket)

        return ticket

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
# GET TICKET STATUS HISTORY
# ---------------------------------------------------------

def get_ticket_status_history(
    db: Session,
    ticket_id: int,
    current_user: User,
):
    ticket = get_ticket_or_404(
        db,
        ticket_id,
    )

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
        .where(
            TicketStatusHistory.ticket_id == ticket_id
        )
        .order_by(
            TicketStatusHistory.changed_at.asc(),
            TicketStatusHistory.id.asc(),
        )
    ).all()

    items = []

    for history, user_name, user_email in history_records:
        items.append({
            "id": history.id,
            "ticket_id": history.ticket_id,
            "old_status": history.old_status,
            "new_status": history.new_status,
            "changed_by_id": history.changed_by_id,
            "changed_by_name": user_name,
            "changed_by_email": user_email,
            "changed_at": history.changed_at,
        })

    return {
        "items": items,
        "total": len(items),
    }
