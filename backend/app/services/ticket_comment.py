from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload
from fastapi import HTTPException, status

from app.models.ticket import Ticket
from app.models.ticket_comment import TicketComment
from app.models.ticket_comment_mention import TicketCommentMention
from app.models.project_member import ProjectMember
from app.models.user import User

from app.services.notification import create_notifications_for_users
from app.services.ticket import create_ticket_activity


# ---------------------------------------------------------
# USER ROLE
# ---------------------------------------------------------

def get_user_role(current_user: User) -> str:
    if not current_user.role:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User role is not configured",
        )

    return current_user.role.name.strip().lower()


# ---------------------------------------------------------
# GET TICKET
# ---------------------------------------------------------

def get_ticket_or_404(
    db: Session,
    ticket_id: int,
) -> Ticket:
    ticket = db.scalar(
        select(Ticket).where(
            Ticket.id == ticket_id,
            Ticket.is_deleted.is_(False),
        )
    )

    if not ticket:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found",
        )

    return ticket


# ---------------------------------------------------------
# TICKET COMMENT AUTHORIZATION
# ---------------------------------------------------------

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


# ---------------------------------------------------------
# GET COMMENT
# ---------------------------------------------------------

def get_comment_or_404(
    db: Session,
    comment_id: int,
) -> TicketComment:
    comment = db.scalar(
        select(TicketComment)
        .options(
            selectinload(TicketComment.user),
            selectinload(TicketComment.mentions).selectinload(
                TicketCommentMention.mentioned_user
            ),
        )
        .where(TicketComment.id == comment_id)
    )

    if not comment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Comment not found",
        )

    return comment


# ---------------------------------------------------------
# COMMENT MODERATION
# ---------------------------------------------------------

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


# ---------------------------------------------------------
# VALIDATE MENTION USERS
# ---------------------------------------------------------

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


# ---------------------------------------------------------
# SYNCHRONIZE COMMENT MENTIONS
# ---------------------------------------------------------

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


# ---------------------------------------------------------
# CREATE TICKET COMMENT
# ---------------------------------------------------------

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

    # Validate parent comment when creating a reply.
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

        # -------------------------------------------------
        # RECORD COMMENT ACTIVITY
        # -------------------------------------------------

        is_reply = comment.parent_comment_id is not None

        create_ticket_activity(
            db=db,
            ticket_id=ticket.id,
            user_id=current_user.id,
            activity_type="COMMENT_ADDED",
            description=(
                "Replied to a comment"
                if is_reply
                else "Added a comment"
            ),
            activity_metadata={
                "comment_id": comment.id,
                "parent_comment_id": comment.parent_comment_id,
                "is_reply": is_reply,
            },
        )

        # Create mention and comment notifications
        ticket_key = f"{ticket.project.key}-{ticket.id}" if ticket.project else f"#{ticket.id}"
        mentioned_ids = [u.id for u in mentioned_users]
        if mentioned_ids:
            create_notifications_for_users(
                db=db,
                recipient_ids=mentioned_ids,
                notification_type="USER_MENTIONED",
                title=f"Mentioned in {ticket_key}",
                message=f"{current_user.full_name} mentioned you on {ticket_key}: {content[:120]}",
                actor_id=current_user.id,
                project_id=ticket.project_id,
                ticket_id=ticket.id,
            )

        mentioned_set = set(mentioned_ids)
        comment_recipients = [
            uid
            for uid in (
                ticket.reporter_id,
                ticket.assignee_id,
                ticket.tester_id,
                ticket.project.project_manager_id if ticket.project else None,
            )
            if uid is not None and uid not in mentioned_set
        ]
        if comment_recipients:
            create_notifications_for_users(
                db=db,
                recipient_ids=comment_recipients,
                notification_type="NEW_COMMENT",
                title=f"New Comment on {ticket_key}",
                message=f"{current_user.full_name} commented on {ticket_key}: {content[:120]}",
                actor_id=current_user.id,
                project_id=ticket.project_id,
                ticket_id=ticket.id,
            )

        # Comment, mentions, notifications and activity are committed together.
        db.commit()

        return get_comment_or_404(db, comment.id)

    except Exception:
        db.rollback()
        raise


# ---------------------------------------------------------
# GET TICKET COMMENTS
# ---------------------------------------------------------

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
                selectinload(TicketComment.user),
                selectinload(TicketComment.mentions).selectinload(
                    TicketCommentMention.mentioned_user
                ),
            )
            .where(TicketComment.ticket_id == ticket_id)
            .order_by(TicketComment.created_at.asc())
        ).all()
    )


# ---------------------------------------------------------
# UPDATE TICKET COMMENT
# ---------------------------------------------------------

def update_ticket_comment(
    db: Session,
    comment_id: int,
    content: str,
    current_user: User,
    mention_user_ids: list[int] | None = None,
) -> TicketComment:

    comment = get_comment_or_404(db, comment_id)

    if comment.ticket.is_deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found",
        )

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
        content_changed = comment.content != cleaned_content

        comment.content = cleaned_content
        if content_changed:
            comment.is_edited = True

        mentions_updated = mention_user_ids is not None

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

        # -------------------------------------------------
        # RECORD COMMENT UPDATE ACTIVITY
        # -------------------------------------------------

        if content_changed or mentions_updated:

            create_ticket_activity(
                db=db,
                ticket_id=comment.ticket_id,
                user_id=current_user.id,
                activity_type="COMMENT_UPDATED",
                description="Updated a comment",
                activity_metadata={
                    "comment_id": comment.id,
                    "content_changed": content_changed,
                    "mentions_updated": mentions_updated,
                },
            )

        # Comment update and activity are committed together.
        db.commit()

        return get_comment_or_404(db, comment.id)

    except Exception:
        db.rollback()
        raise


# ---------------------------------------------------------
# DELETE TICKET COMMENT
# ---------------------------------------------------------

def delete_ticket_comment(
    db: Session,
    comment_id: int,
    current_user: User,
) -> None:

    comment = get_comment_or_404(db, comment_id)

    if comment.ticket.is_deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found",
        )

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
        # Capture IDs before deleting the comment.
        ticket_id = comment.ticket_id
        parent_comment_id = comment.parent_comment_id

        # -------------------------------------------------
        # RECORD COMMENT DELETION ACTIVITY
        # -------------------------------------------------

        create_ticket_activity(
            db=db,
            ticket_id=ticket_id,
            user_id=current_user.id,
            activity_type="COMMENT_DELETED",
            description="Deleted a comment",
            activity_metadata={
                "comment_id": comment_id,
                "parent_comment_id": parent_comment_id,
            },
        )

        db.delete(comment)

        # Comment deletion and activity are committed together.
        db.commit()

    except Exception:
        db.rollback()
        raise