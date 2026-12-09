
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.user import User

from app.schemas.ticket import (
    TicketCreate,
    TicketUpdate,
    TicketResponse,
    TicketListResponse,
    TicketStatusHistoryListResponse,
)

from app.services.ticket import (
    create_ticket,
    get_tickets,
    get_ticket,
    update_ticket,
    get_ticket_status_history,
)

from app.api.dependencies import get_current_user


router = APIRouter(
    prefix="/tickets",
    tags=["Tickets"],
)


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
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_tickets(
        db=db,
        current_user=current_user,
        project_id=project_id,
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
