from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.sprint import (
    SprintCompleteRequest,
    SprintCreate,
    SprintResponse,
    SprintStatus,
    SprintTicketMembershipRequest,
    SprintUpdate,
)
from app.services.sprint import (
    add_tickets_to_sprint,
    complete_sprint,
    create_sprint,
    delete_sprint,
    get_sprint_detail,
    list_sprints,
    remove_tickets_from_sprint,
    start_sprint,
    update_sprint,
)


router = APIRouter(
    prefix="/sprints",
    tags=["Sprint Management"],
)


@router.get("/", response_model=list[SprintResponse])
def get_sprints_endpoint(
    project_id: int | None = Query(default=None, gt=0),
    status_filter: SprintStatus | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return list_sprints(
        db=db,
        current_user=current_user,
        project_id=project_id,
        status_filter=status_filter,
    )


@router.post("/", response_model=SprintResponse, status_code=status.HTTP_201_CREATED)
def create_sprint_endpoint(
    sprint_data: SprintCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return create_sprint(
        db=db,
        sprint_data=sprint_data,
        current_user=current_user,
    )


@router.get("/{sprint_id}", response_model=SprintResponse)
def get_sprint_endpoint(
    sprint_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_sprint_detail(
        db=db,
        sprint_id=sprint_id,
        current_user=current_user,
    )


@router.patch("/{sprint_id}", response_model=SprintResponse)
def update_sprint_endpoint(
    sprint_id: int,
    sprint_data: SprintUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return update_sprint(
        db=db,
        sprint_id=sprint_id,
        sprint_data=sprint_data,
        current_user=current_user,
    )


@router.post("/{sprint_id}/start", response_model=SprintResponse)
def start_sprint_endpoint(
    sprint_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return start_sprint(
        db=db,
        sprint_id=sprint_id,
        current_user=current_user,
    )


@router.post("/{sprint_id}/complete", response_model=SprintResponse)
def complete_sprint_endpoint(
    sprint_id: int,
    complete_data: SprintCompleteRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return complete_sprint(
        db=db,
        sprint_id=sprint_id,
        complete_data=complete_data,
        current_user=current_user,
    )


@router.post("/{sprint_id}/tickets", response_model=SprintResponse)
def add_sprint_tickets_endpoint(
    sprint_id: int,
    payload: SprintTicketMembershipRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return add_tickets_to_sprint(
        db=db,
        sprint_id=sprint_id,
        ticket_ids=payload.ticket_ids,
        current_user=current_user,
    )


@router.post("/{sprint_id}/tickets/remove", response_model=SprintResponse)
def remove_sprint_tickets_endpoint(
    sprint_id: int,
    payload: SprintTicketMembershipRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return remove_tickets_from_sprint(
        db=db,
        sprint_id=sprint_id,
        ticket_ids=payload.ticket_ids,
        current_user=current_user,
    )


@router.delete("/{sprint_id}/tickets/{ticket_id}", response_model=SprintResponse)
def remove_single_sprint_ticket_endpoint(
    sprint_id: int,
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return remove_tickets_from_sprint(
        db=db,
        sprint_id=sprint_id,
        ticket_ids=[ticket_id],
        current_user=current_user,
    )


@router.delete("/{sprint_id}")
def delete_sprint_endpoint(
    sprint_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return delete_sprint(
        db=db,
        sprint_id=sprint_id,
        current_user=current_user,
    )
