from fastapi import HTTPException, status
from sqlalchemy import select, func
from sqlalchemy.orm import Session

from app.models.ticket_activity import TicketActivity
from app.models.user import User

from app.services.ticket import get_ticket


# ---------------------------------------------------------
# GET TICKET ACTIVITIES
# ---------------------------------------------------------

def get_ticket_activities(
    db: Session,
    ticket_id: int,
    current_user: User,
    page: int = 1,
    page_size: int = 20,
):
    """
    Retrieve the activity timeline for a ticket.

    Activities are returned newest first.

    Access is authorized through the existing ticket service.
    """

    # -----------------------------------------------------
    # VALIDATE PAGINATION
    # -----------------------------------------------------

    if page < 1 or page_size < 1 or page_size > 100:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid pagination values",
        )

    # -----------------------------------------------------
    # VALIDATE TICKET ACCESS
    # -----------------------------------------------------

    get_ticket(
        db=db,
        ticket_id=ticket_id,
        current_user=current_user,
    )

    # -----------------------------------------------------
    # COUNT ACTIVITIES
    # -----------------------------------------------------

    total = db.scalar(
        select(func.count(TicketActivity.id)).where(
            TicketActivity.ticket_id == ticket_id
        )
    ) or 0

    # -----------------------------------------------------
    # FETCH ACTIVITIES WITH USER DETAILS
    # -----------------------------------------------------

    activity_records = db.execute(
        select(
            TicketActivity,
            User.full_name.label("user_name"),
            User.email.label("user_email"),
        )
        .outerjoin(
            User,
            TicketActivity.user_id == User.id,
        )
        .where(
            TicketActivity.ticket_id == ticket_id
        )
        .order_by(
            TicketActivity.created_at.desc(),
            TicketActivity.id.desc(),
        )
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    # -----------------------------------------------------
    # BUILD RESPONSE
    # -----------------------------------------------------

    items = []

    for activity, user_name, user_email in activity_records:

        items.append({
            "id": activity.id,
            "ticket_id": activity.ticket_id,

            "user_id": activity.user_id,
            "user_name": user_name,
            "user_email": user_email,

            "activity_type": activity.activity_type,
            "description": activity.description,

            "activity_metadata": activity.activity_metadata,

            "created_at": activity.created_at,
        })

    total_pages = (total + page_size - 1) // page_size

    return {
        "items": items,
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
    }