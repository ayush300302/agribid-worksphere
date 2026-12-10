from datetime import datetime, timezone

from fastapi import HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models.ticket_attachment import TicketAttachment
from app.models.user import User

from app.services.attachment_storage import (
    validate_upload,
    save_upload_to_disk,
    resolve_stored_file,
)
from app.services.ticket_comment import (
    get_ticket_or_404,
    authorize_ticket_comment_access,
    get_user_role,
)
from app.services.ticket import create_ticket_activity


def get_attachment_or_404(
    db: Session,
    attachment_id: int,
) -> TicketAttachment:
    attachment = db.scalar(
        select(TicketAttachment)
        .options(selectinload(TicketAttachment.uploaded_by))
        .where(
            TicketAttachment.id == attachment_id,
            TicketAttachment.is_deleted.is_(False),
        )
    )

    if not attachment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Attachment not found",
        )

    return attachment


def can_delete_attachment(
    current_user: User,
    attachment: TicketAttachment,
) -> bool:
    role = get_user_role(current_user)

    if role == "admin":
        return True

    if (
        role == "project manager"
        and attachment.ticket.project.project_manager_id == current_user.id
    ):
        return True

    if (
        role in ("developer", "tester")
        and attachment.uploaded_by_id == current_user.id
    ):
        return True

    return False


async def create_ticket_attachment(
    db: Session,
    ticket_id: int,
    file: UploadFile,
    current_user: User,
) -> TicketAttachment:
    ticket = get_ticket_or_404(db, ticket_id)

    authorize_ticket_comment_access(
        db,
        ticket,
        current_user,
    )

    original_filename = await validate_upload(file)
    destination = None

    try:
        stored_filename, destination, file_size = await save_upload_to_disk(
            file,
            original_filename,
        )

        attachment = TicketAttachment(
            ticket_id=ticket.id,
            uploaded_by_id=current_user.id,
            filename=original_filename,
            stored_filename=stored_filename,
            file_path=f"uploads/{stored_filename}",
            content_type=file.content_type,
            file_size=file_size,
        )

        db.add(attachment)
        db.flush()

        create_ticket_activity(
            db=db,
            ticket_id=ticket.id,
            user_id=current_user.id,
            activity_type="ATTACHMENT_UPLOADED",
            description=f"Uploaded attachment '{original_filename}'",
            activity_metadata={
                "attachment_id": attachment.id,
                "filename": original_filename,
                "content_type": file.content_type,
                "file_size": file_size,
            },
        )

        db.commit()
        return get_attachment_or_404(db, attachment.id)

    except Exception:
        db.rollback()
        if destination is not None and destination.exists():
            destination.unlink()
        raise

    finally:
        await file.close()


def get_ticket_attachments(
    db: Session,
    ticket_id: int,
    current_user: User,
) -> list[TicketAttachment]:
    ticket = get_ticket_or_404(db, ticket_id)

    authorize_ticket_comment_access(
        db,
        ticket,
        current_user,
    )

    return list(
        db.scalars(
            select(TicketAttachment)
            .options(selectinload(TicketAttachment.uploaded_by))
            .where(
                TicketAttachment.ticket_id == ticket_id,
                TicketAttachment.is_deleted.is_(False),
            )
            .order_by(TicketAttachment.created_at.desc())
        ).all()
    )


def get_attachment_for_download(
    db: Session,
    attachment_id: int,
    current_user: User,
    record_download_activity: bool = True,
):
    attachment = get_attachment_or_404(db, attachment_id)

    authorize_ticket_comment_access(
        db,
        attachment.ticket,
        current_user,
    )

    file_path = resolve_stored_file(attachment.stored_filename)

    if record_download_activity:
        try:
            create_ticket_activity(
                db=db,
                ticket_id=attachment.ticket_id,
                user_id=current_user.id,
                activity_type="ATTACHMENT_DOWNLOADED",
                description=f"Downloaded attachment '{attachment.filename}'",
                activity_metadata={
                    "attachment_id": attachment.id,
                    "filename": attachment.filename,
                    "content_type": attachment.content_type,
                    "file_size": attachment.file_size,
                },
            )
            db.commit()
        except Exception:
            db.rollback()
            raise

    return attachment, file_path


def delete_ticket_attachment(
    db: Session,
    attachment_id: int,
    current_user: User,
) -> None:
    attachment = get_attachment_or_404(db, attachment_id)

    authorize_ticket_comment_access(
        db,
        attachment.ticket,
        current_user,
    )

    if not can_delete_attachment(current_user, attachment):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not allowed to delete this attachment",
        )

    try:
        create_ticket_activity(
            db=db,
            ticket_id=attachment.ticket_id,
            user_id=current_user.id,
            activity_type="ATTACHMENT_DELETED",
            description=f"Deleted attachment '{attachment.filename}'",
            activity_metadata={
                "attachment_id": attachment.id,
                "filename": attachment.filename,
                "content_type": attachment.content_type,
                "file_size": attachment.file_size,
            },
        )

        # Soft delete according to retention policy
        attachment.is_deleted = True
        attachment.deleted_at = datetime.now(timezone.utc)
        attachment.deleted_by_id = current_user.id

        db.commit()

    except Exception:
        db.rollback()
        raise
