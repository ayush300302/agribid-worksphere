from datetime import datetime, timezone

from fastapi import HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models.project_attachment import ProjectAttachment
from app.models.user import User

from app.services.attachment_storage import (
    validate_upload,
    save_upload_to_disk,
    resolve_stored_file,
)
from app.services.project import get_project_or_404, authorize_project_access
from app.services.ticket_comment import get_user_role


def get_project_attachment_or_404(
    db: Session,
    attachment_id: int,
) -> ProjectAttachment:
    attachment = db.scalar(
        select(ProjectAttachment)
        .options(selectinload(ProjectAttachment.uploaded_by))
        .where(
            ProjectAttachment.id == attachment_id,
            ProjectAttachment.is_deleted.is_(False),
        )
    )

    if not attachment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project attachment not found",
        )

    return attachment


def can_delete_project_attachment(
    current_user: User,
    attachment: ProjectAttachment,
) -> bool:
    role = get_user_role(current_user)

    if role == "admin":
        return True

    if (
        role == "project manager"
        and attachment.project.project_manager_id == current_user.id
    ):
        return True

    if (
        role in ("developer", "tester")
        and attachment.uploaded_by_id == current_user.id
    ):
        return True

    return False


async def create_project_attachment(
    db: Session,
    project_id: int,
    file: UploadFile,
    current_user: User,
) -> ProjectAttachment:
    project = get_project_or_404(db, project_id)

    authorize_project_access(
        db=db,
        project=project,
        current_user=current_user,
    )

    if project.status == "Archived":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot upload attachments to an archived project",
        )

    original_filename = await validate_upload(file)
    destination = None

    try:
        stored_filename, destination, file_size = await save_upload_to_disk(
            file,
            original_filename,
        )

        attachment = ProjectAttachment(
            project_id=project.id,
            uploaded_by_id=current_user.id,
            filename=original_filename,
            stored_filename=stored_filename,
            file_path=f"uploads/{stored_filename}",
            content_type=file.content_type,
            file_size=file_size,
        )

        db.add(attachment)
        db.commit()

        return get_project_attachment_or_404(db, attachment.id)

    except Exception:
        db.rollback()
        if destination is not None and destination.exists():
            destination.unlink()
        raise

    finally:
        await file.close()


def get_project_attachments(
    db: Session,
    project_id: int,
    current_user: User,
) -> list[ProjectAttachment]:
    project = get_project_or_404(db, project_id)

    authorize_project_access(
        db=db,
        project=project,
        current_user=current_user,
    )

    return list(
        db.scalars(
            select(ProjectAttachment)
            .options(selectinload(ProjectAttachment.uploaded_by))
            .where(
                ProjectAttachment.project_id == project_id,
                ProjectAttachment.is_deleted.is_(False),
            )
            .order_by(ProjectAttachment.created_at.desc())
        ).all()
    )


def get_project_attachment_for_download(
    db: Session,
    attachment_id: int,
    current_user: User,
):
    attachment = get_project_attachment_or_404(db, attachment_id)

    authorize_project_access(
        db=db,
        project=attachment.project,
        current_user=current_user,
    )

    file_path = resolve_stored_file(attachment.stored_filename)
    return attachment, file_path


def delete_project_attachment(
    db: Session,
    attachment_id: int,
    current_user: User,
) -> None:
    attachment = get_project_attachment_or_404(db, attachment_id)

    authorize_project_access(
        db=db,
        project=attachment.project,
        current_user=current_user,
    )

    if not can_delete_project_attachment(current_user, attachment):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not allowed to delete this project attachment",
        )

    try:
        attachment.is_deleted = True
        attachment.deleted_at = datetime.now(timezone.utc)
        attachment.deleted_by_id = current_user.id
        db.commit()
    except Exception:
        db.rollback()
        raise
