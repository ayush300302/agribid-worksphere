from fastapi import (
    APIRouter,
    Depends,
    File,
    Query,
    UploadFile,
    status,
)
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.project_attachment import ProjectAttachmentResponse
from app.services.attachment_storage import build_attachment_file_response
from app.services.project_attachment import (
    create_project_attachment,
    delete_project_attachment,
    get_project_attachment_for_download,
    get_project_attachments,
)


router = APIRouter(tags=["Project Attachments"])


@router.post(
    "/projects/{project_id}/attachments/",
    response_model=ProjectAttachmentResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_project_attachment(
    project_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await create_project_attachment(
        db=db,
        project_id=project_id,
        file=file,
        current_user=current_user,
    )


@router.get(
    "/projects/{project_id}/attachments/",
    response_model=list[ProjectAttachmentResponse],
)
def list_project_attachments(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_project_attachments(
        db=db,
        project_id=project_id,
        current_user=current_user,
    )


@router.get(
    "/project-attachments/{attachment_id}/download",
)
def download_project_attachment(
    attachment_id: int,
    inline: bool = Query(default=False),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    attachment, file_path = get_project_attachment_for_download(
        db=db,
        attachment_id=attachment_id,
        current_user=current_user,
    )

    return build_attachment_file_response(
        file_path=file_path,
        filename=attachment.filename,
        content_type=attachment.content_type,
        inline=inline,
    )


@router.get(
    "/project-attachments/{attachment_id}/preview",
)
def preview_project_attachment(
    attachment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    attachment, file_path = get_project_attachment_for_download(
        db=db,
        attachment_id=attachment_id,
        current_user=current_user,
    )

    return build_attachment_file_response(
        file_path=file_path,
        filename=attachment.filename,
        content_type=attachment.content_type,
        inline=True,
    )


@router.delete(
    "/project-attachments/{attachment_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def remove_project_attachment(
    attachment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    delete_project_attachment(
        db=db,
        attachment_id=attachment_id,
        current_user=current_user,
    )
