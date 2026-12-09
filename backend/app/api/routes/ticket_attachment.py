
from fastapi import (
    APIRouter,
    Depends,
    File,
    UploadFile,
    status,
)
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.api.dependencies import get_current_user

from app.models.user import User

from app.schemas.ticket_attachment import TicketAttachmentResponse

from app.services.ticket_attachment import (
    create_ticket_attachment,
    get_ticket_attachments,
    get_attachment_for_download,
    delete_ticket_attachment,
)


router = APIRouter(tags=["Ticket Attachments"])


@router.post(
    "/ticket/{ticket_id}/attachments/",
    response_model=TicketAttachmentResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_attachment(
    ticket_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await create_ticket_attachment(
        db=db,
        ticket_id=ticket_id,
        file=file,
        current_user=current_user,
    )


@router.get(
    "/ticket/{ticket_id}/attachments/",
    response_model=list[TicketAttachmentResponse],
)
def list_attachments(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_ticket_attachments(
        db=db,
        ticket_id=ticket_id,
        current_user=current_user,
    )


@router.get(
    "/ticket-attachments/{attachment_id}/download",
)
def download_attachment(
    attachment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    attachment, file_path = get_attachment_for_download(
        db=db,
        attachment_id=attachment_id,
        current_user=current_user,
    )

    return FileResponse(
        path=file_path,
        filename=attachment.filename,
        media_type=attachment.content_type or "application/octet-stream",
    )


@router.delete(
    "/ticket-attachments/{attachment_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def remove_attachment(
    attachment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    delete_ticket_attachment(
        db=db,
        attachment_id=attachment_id,
        current_user=current_user,
    )
