
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.api.dependencies import get_current_user

from app.models.user import User

from app.schemas.ticket_comment import (
    TicketCommentCreate,
    TicketCommentUpdate,
    TicketCommentResponse,
)

from app.services.ticket_comment import (
    create_ticket_comment,
    get_ticket_comments,
    update_ticket_comment,
    delete_ticket_comment,
)


router = APIRouter(tags=["Ticket Comments"])


@router.post(
    "/tickets/{ticket_id}/comments/",
    response_model=TicketCommentResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_comment(
    ticket_id: int,
    comment_data: TicketCommentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return create_ticket_comment(
        db=db,
        ticket_id=ticket_id,
        comment_data=comment_data,
        current_user=current_user,
    )


@router.get(
    "/tickets/{ticket_id}/comments/",
    response_model=list[TicketCommentResponse],
)
def list_comments(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_ticket_comments(
        db=db,
        ticket_id=ticket_id,
        current_user=current_user,
    )


@router.patch(
    "/ticket-comments/{comment_id}",
    response_model=TicketCommentResponse,
)
def update_comment(
    comment_id: int,
    comment_data: TicketCommentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return update_ticket_comment(
        db=db,
        comment_id=comment_id,
        content=comment_data.content,
        current_user=current_user,
        mention_user_ids=comment_data.mention_user_ids,
    )


@router.delete(
    "/ticket-comments/{comment_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def remove_comment(
    comment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    delete_ticket_comment(
        db=db,
        comment_id=comment_id,
        current_user=current_user,
    )
