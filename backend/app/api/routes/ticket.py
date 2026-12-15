from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.db.session import get_db
from app.models.user import User

from app.schemas.ticket import (
    LabelResponse,
    TicketActivityListResponse,
    TicketAssignmentHistoryListResponse,
    TicketCreate,
    TicketDeleteResponse,
    TicketListResponse,
    TicketPriority,
    TicketResponse,
    TicketStatus,
    TicketStatusHistoryListResponse,
    TicketType,
    TicketUpdate,
)

from app.services.ticket import (
    create_ticket,
    get_labels,
    get_ticket,
    get_ticket_assignment_history,
    get_ticket_status_history,
    get_tickets,
    restore_ticket,
    soft_delete_ticket,
    update_ticket,
)
from app.services.ticket_activity import get_ticket_activities


router = APIRouter(
    prefix="/tickets",
    tags=["Tickets"],
)


# ---------------------------------------------------------
# LIST LABELS
# ---------------------------------------------------------

@router.get(
    "/labels/",
    response_model=list[LabelResponse],
)
def list_labels_endpoint(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_labels(db=db)


# ---------------------------------------------------------
# CREATE TICKET
# ---------------------------------------------------------

@router.post(
    "/",
    response_model=TicketResponse,
    status_code=201,
)
def create_ticket_endpoint(
    ticket_data: TicketCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return create_ticket(
        db=db,
        ticket_data=ticket_data,
        current_user=current_user,
    )


# ---------------------------------------------------------
# LIST TICKETS
# ---------------------------------------------------------

@router.get(
    "/",
    response_model=TicketListResponse,
)
def get_tickets_endpoint(
    project_id: int | None = Query(default=None, gt=0),
    search: str | None = Query(default=None, max_length=200),
    status: list[TicketStatus] | None = Query(default=None),
    priority: list[TicketPriority] | None = Query(default=None),
    ticket_type: list[TicketType] | None = Query(default=None),
    assignee_id: int | None = Query(default=None, gt=0),
    unassigned: bool | None = Query(default=None),
    reporter_id: int | None = Query(default=None, gt=0),
    tester_id: int | None = Query(default=None, gt=0),
    team_id: int | None = Query(default=None, gt=0),
    sprint_id: int | None = Query(default=None, gt=0),
    backlog_only: bool | None = Query(default=None),
    labels: list[str] | None = Query(default=None),
    due_date_from: date | None = Query(default=None),
    due_date_to: date | None = Query(default=None),
    created_from: date | None = Query(default=None),
    created_to: date | None = Query(default=None),
    overdue: bool | None = Query(default=None),
    include_deleted: bool = Query(default=False),
    sort_by: Literal["created_at", "updated_at", "due_date", "priority"] = Query(
        default="created_at"
    ),
    sort_order: Literal["asc", "desc"] = Query(default="desc"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_tickets(
        db=db,
        current_user=current_user,
        project_id=project_id,
        search=search,
        statuses=status,
        priorities=priority,
        ticket_types=ticket_type,
        assignee_id=assignee_id,
        unassigned=unassigned,
        reporter_id=reporter_id,
        tester_id=tester_id,
        team_id=team_id,
        sprint_id=sprint_id,
        backlog_only=backlog_only,
        labels=labels,
        due_date_from=due_date_from,
        due_date_to=due_date_to,
        created_from=created_from,
        created_to=created_to,
        overdue=overdue,
        include_deleted=include_deleted,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
    )


# ---------------------------------------------------------
# GET TICKET STATUS HISTORY
# ---------------------------------------------------------

@router.get(
    "/{ticket_id}/history/",
    response_model=TicketStatusHistoryListResponse,
)
def get_ticket_status_history_endpoint(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_ticket_status_history(
        db=db,
        ticket_id=ticket_id,
        current_user=current_user,
    )


# ---------------------------------------------------------
# GET TICKET ASSIGNMENT HISTORY
# ---------------------------------------------------------

@router.get(
    "/{ticket_id}/assignment-history/",
    response_model=TicketAssignmentHistoryListResponse,
)
def get_ticket_assignment_history_endpoint(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_ticket_assignment_history(
        db=db,
        ticket_id=ticket_id,
        current_user=current_user,
    )


# ---------------------------------------------------------
# GET TICKET ACTIVITY TIMELINE
# ---------------------------------------------------------

@router.get(
    "/{ticket_id}/activities/",
    response_model=TicketActivityListResponse,
)
def get_ticket_activities_endpoint(
    ticket_id: int,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_ticket_activities(
        db=db,
        ticket_id=ticket_id,
        current_user=current_user,
        page=page,
        page_size=page_size,
    )


# ---------------------------------------------------------
# GET SINGLE TICKET
# ---------------------------------------------------------

@router.get(
    "/{ticket_id}",
    response_model=TicketResponse,
)
def get_ticket_endpoint(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_ticket(
        db=db,
        ticket_id=ticket_id,
        current_user=current_user,
    )


# ---------------------------------------------------------
# UPDATE TICKET
# ---------------------------------------------------------

@router.patch(
    "/{ticket_id}",
    response_model=TicketResponse,
)
def update_ticket_endpoint(
    ticket_id: int,
    ticket_data: TicketUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return update_ticket(
        db=db,
        ticket_id=ticket_id,
        ticket_data=ticket_data,
        current_user=current_user,
    )


# ---------------------------------------------------------
# SOFT DELETE & RESTORE TICKET
# ---------------------------------------------------------

@router.delete(
    "/{ticket_id}",
    response_model=TicketDeleteResponse,
)
def delete_ticket_endpoint(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return soft_delete_ticket(
        db=db,
        ticket_id=ticket_id,
        current_user=current_user,
    )


@router.patch(
    "/{ticket_id}/restore",
    response_model=TicketResponse,
)
def restore_ticket_endpoint(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return restore_ticket(
        db=db,
        ticket_id=ticket_id,
        current_user=current_user,
    )