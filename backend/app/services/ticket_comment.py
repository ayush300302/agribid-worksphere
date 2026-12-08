
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload
from fastapi import HTTPException, status

from app.models.ticket import Ticket
from app.models.ticket_comment import TicketComment
from app.models.ticket_comment_mention import TicketCommentMention
from app.models.project_member import ProjectMember
from app.models.user import User


def get_user_role(current_user: User) -> str:
    if not current_user.role:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User role is not configured",
        )

    return current_user.role.name.strip().lower()


def get_ticket_or_404(
    db: Session,
    ticket_id: int,
) -> Ticket:
    ticket = db.scalar(
        select(Ticket).where(Ticket.id == ticket_id)
    )

    if not ticket:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found",
        )

    return ticket


def authorize_ticket_comment_access(
    db: Session,
    ticket: Ticket,
    current_user: User,
) -> None:
    if not current_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Inactive users cannot access ticket comments",
        )

    role = get_user_role(current_user)
    project = ticket.project

    if role == "admin":
        return

    if role == "project manager":
        if project.project_manager_id == current_user.id:
            return

        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only comment on tickets in your own projects",
        )

    if role in ("developer", "tester"):
        membership = db.scalar(
            select(ProjectMember).where(
                ProjectMember.project_id == ticket.project_id,
                ProjectMember.user_id == current_user.id,
                ProjectMember.left_at.is_(None),
            )
        )

        if membership:
            return

        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You must be an active member of this project to comment",
        )

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="You are not allowed to access ticket comments",
    )


def get_comment_or_404(
    db: Session,
    comment_id: int,
) -> TicketComment:
    comment = db.scalar(
        select(TicketComment)
        .options(
            selectinload(TicketComment.mentions).selectinload(
                TicketCommentMention.mentioned_user
            )
        )
        .where(TicketComment.id == comment_id)
    )

    if not comment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Comment not found",
        )

    return comment


def can_moderate_comment(
    current_user: User,
    ticket: Ticket,
) -> bool:
    role = get_user_role(current_user)

    return (
        role == "admin"
        or (
            role == "project manager"
            and ticket.project.project_manager_id == current_user.id
        )
    )


def validate_mention_users(
    db: Session,
    ticket: Ticket,
    mention_user_ids: list[int],
) -> list[User]:
    # Remove duplicate IDs while preserving their order.
    unique_ids = list(dict.fromkeys(mention_user_ids))

    if not unique_ids:
        return []

    users = list(
        db.scalars(
            select(User).where(
                User.id.in_(unique_ids),
                User.is_active.is_(True),
            )
        ).all()
    )

    users_by_id = {
        user.id: user
        for user in users
    }

    # The owning Project Manager can be mentioned.
    eligible_ids = {
        ticket.project.project_manager_id
    }

    # Active project members can also be mentioned.
    active_member_ids = set(
        db.scalars(
            select(ProjectMember.user_id).where(
                ProjectMember.project_id == ticket.project_id,
                ProjectMember.user_id.in_(unique_ids),
                ProjectMember.left_at.is_(None),
            )
        ).all()
    )

    eligible_ids.update(active_member_ids)

    invalid_ids = [
        user_id
        for user_id in unique_ids
        if (
            user_id not in users_by_id
            or user_id not in eligible_ids
        )
    ]

    if invalid_ids:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "message": (
                    "Mentioned users must be active members "
                    "of this project or its owning Project Manager"
                ),
                "invalid_user_ids": invalid_ids,
            },
        )

    return [
        users_by_id[user_id]
        for user_id in unique_ids
    ]


def sync_comment_mentions(
    comment: TicketComment,
    mentioned_users: list[User],
) -> None:
    # Replace existing mentions with the newly validated list.
    comment.mentions = [
        TicketCommentMention(
            mentioned_user=user,
        )
        for user in mentioned_users
    ]


def create_ticket_comment(
    db: Session,
    ticket_id: int,
    comment_data,
    current_user: User,
) -> TicketComment:
    ticket = get_ticket_or_404(db, ticket_id)

    authorize_ticket_comment_access(
        db,
        ticket,
        current_user,
    )

    content = comment_data.content.strip()

    if not content:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Comment cannot be empty",
        )

    if comment_data.parent_comment_id is not None:
        parent_comment = get_comment_or_404(
            db,
            comment_data.parent_comment_id,
        )

        if parent_comment.ticket_id != ticket.id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Parent comment belongs to another ticket",
            )

        if parent_comment.parent_comment_id is not None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Replies to replies are not allowed",
            )

    mentioned_users = validate_mention_users(
        db,
        ticket,
        getattr(comment_data, "mention_user_ids", []),
    )

    comment = TicketComment(
        ticket_id=ticket.id,
        user_id=current_user.id,
        parent_comment_id=comment_data.parent_comment_id,
        content=content,
    )

    try:
        db.add(comment)
        db.flush()

        sync_comment_mentions(
            comment,
            mentioned_users,
        )

        db.commit()

        return get_comment_or_404(db, comment.id)

    except Exception:
        db.rollback()
        raise


def get_ticket_comments(
    db: Session,
    ticket_id: int,
    current_user: User,
) -> list[TicketComment]:
    ticket = get_ticket_or_404(db, ticket_id)

    authorize_ticket_comment_access(
        db,
        ticket,
        current_user,
    )

    return list(
        db.scalars(
            select(TicketComment)
            .options(
                selectinload(TicketComment.mentions).selectinload(
                    TicketCommentMention.mentioned_user
                )
            )
            .where(TicketComment.ticket_id == ticket_id)
            .order_by(TicketComment.created_at.asc())
        ).all()
    )


def update_ticket_comment(
    db: Session,
    comment_id: int,
    content: str,
    current_user: User,
    mention_user_ids: list[int] | None = None,
) -> TicketComment:
    comment = get_comment_or_404(db, comment_id)

    authorize_ticket_comment_access(
        db,
        comment.ticket,
        current_user,
    )

    is_author = comment.user_id == current_user.id
    is_moderator = can_moderate_comment(
        current_user,
        comment.ticket,
    )

    if not is_author and not is_moderator:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only edit your own comments",
        )

    cleaned_content = content.strip()

    if not cleaned_content:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Comment cannot be empty",
        )

    try:
        comment.content = cleaned_content

        # Only synchronize mentions when IDs are explicitly provided.
        if mention_user_ids is not None:
            mentioned_users = validate_mention_users(
                db,
                comment.ticket,
                mention_user_ids,
            )

            sync_comment_mentions(
                comment,
                mentioned_users,
            )

        db.commit()

        return get_comment_or_404(db, comment.id)

    except Exception:
        db.rollback()
        raise


def delete_ticket_comment(
    db: Session,
    comment_id: int,
    current_user: User,
) -> None:
    comment = get_comment_or_404(db, comment_id)

    authorize_ticket_comment_access(
        db,
        comment.ticket,
        current_user,
    )

    is_author = comment.user_id == current_user.id
    is_moderator = can_moderate_comment(
        current_user,
        comment.ticket,
    )

    if not is_author and not is_moderator:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only delete your own comments",
        )

    try:
        db.delete(comment)
        db.commit()

    except Exception:
        db.rollback()
        raise
