
import uuid
import zipfile
from pathlib import Path

from fastapi import HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.ticket import Ticket
from app.models.ticket_attachment import TicketAttachment
from app.models.user import User

from app.services.ticket_comment import (
    get_ticket_or_404,
    authorize_ticket_comment_access,
    get_user_role,
)


# Storage directory: backend/uploads/
BASE_DIR = Path(__file__).resolve().parents[2]
UPLOAD_DIR = BASE_DIR / "uploads"


# Upload restrictions
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB


ALLOWED_EXTENSIONS = {
    ".pdf",
    ".png",
    ".jpg",
    ".jpeg",
    ".gif",
    ".webp",
    ".txt",
    ".csv",
    ".doc",
    ".docx",
    ".xls",
    ".xlsx",
    ".ppt",
    ".pptx",
    ".zip",
}


# Expected MIME types for each extension
EXPECTED_CONTENT_TYPES = {
    ".pdf": {"application/pdf"},
    ".png": {"image/png"},
    ".jpg": {"image/jpeg"},
    ".jpeg": {"image/jpeg"},
    ".gif": {"image/gif"},
    ".webp": {"image/webp"},
    ".txt": {"text/plain"},
    ".csv": {"text/csv"},
    ".doc": {"application/msword"},
    ".docx": {
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    },
    ".xls": {"application/vnd.ms-excel"},
    ".xlsx": {
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    },
    ".ppt": {"application/vnd.ms-powerpoint"},
    ".pptx": {
        "application/vnd.openxmlformats-officedocument.presentationml.presentation"
    },
    ".zip": {
        "application/zip",
        "application/x-zip-compressed",
    },
}


# File signatures (magic bytes)
FILE_SIGNATURES = {
    ".pdf": (b"%PDF-",),
    ".png": (b"\x89PNG\r\n\x1a\n",),
    ".jpg": (b"\xff\xd8\xff",),
    ".jpeg": (b"\xff\xd8\xff",),
    ".gif": (b"GIF87a", b"GIF89a"),
    ".doc": (b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1",),
    ".xls": (b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1",),
    ".ppt": (b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1",),
    ".zip": (
        b"PK\x03\x04",
        b"PK\x05\x06",
        b"PK\x07\x08",
    ),
}


# Required internal files for modern Office documents
OFFICE_PACKAGE_FILES = {
    ".docx": {
        "[Content_Types].xml",
        "word/document.xml",
    },
    ".xlsx": {
        "[Content_Types].xml",
        "xl/workbook.xml",
    },
    ".pptx": {
        "[Content_Types].xml",
        "ppt/presentation.xml",
    },
}


def validate_zip_archive(
    file: UploadFile,
    extension: str,
) -> None:
    """
    Validate ZIP archives and modern Office document structures.
    """

    try:
        file.file.seek(0)

        with zipfile.ZipFile(file.file) as archive:

            # Check archive integrity
            corrupted_file = archive.testzip()

            if corrupted_file is not None:
                raise ValueError("Corrupted ZIP archive")

            # Validate Office document structure
            if extension in OFFICE_PACKAGE_FILES:
                archive_files = set(archive.namelist())

                required_files = OFFICE_PACKAGE_FILES[extension]

                if not required_files.issubset(archive_files):
                    raise ValueError("Invalid Office document structure")

    except (zipfile.BadZipFile, ValueError, OSError):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or corrupted ZIP/Office document",
        )

    finally:
        file.file.seek(0)


async def validate_attachment(file: UploadFile) -> str:
    """
    Validate filename, extension, MIME type and actual file contents.
    """

    filename = Path(file.filename or "").name.strip()

    # Validate filename
    if not filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Filename is required",
        )

    if len(filename) > 255:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Filename cannot exceed 255 characters",
        )

    # Validate extension
    extension = Path(filename).suffix.lower()

    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File type is not allowed",
        )

    # Validate MIME type
    content_type = (file.content_type or "").lower()

    if content_type not in EXPECTED_CONTENT_TYPES[extension]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File content type does not match its extension",
        )

    # Read initial bytes for signature validation
    header = await file.read(16)
    await file.seek(0)

    # Validate magic bytes
    signatures = FILE_SIGNATURES.get(extension)

    if signatures:
        valid_signature = any(
            header.startswith(signature)
            for signature in signatures
        )

        if not valid_signature:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="File content does not match its extension",
            )

    # WEBP requires both RIFF and WEBP markers
    if extension == ".webp":

        if len(header) < 12 or header[:4] != b"RIFF" or header[8:12] != b"WEBP":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid WEBP file signature",
            )

    # Text and CSV validation
    if extension in (".txt", ".csv"):

        content = await file.read(8192)
        await file.seek(0)

        if b"\x00" in content:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Binary content is not allowed for text files",
            )

        try:
            content.decode("utf-8-sig")

        except UnicodeDecodeError:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Text files must contain valid UTF-8 content",
            )

    # Validate ZIP and Office document structures
    if extension in OFFICE_PACKAGE_FILES or extension == ".zip":
        validate_zip_archive(file, extension)

    return filename


def get_attachment_or_404(
    db: Session,
    attachment_id: int,
) -> TicketAttachment:

    attachment = db.scalar(
        select(TicketAttachment).where(
            TicketAttachment.id == attachment_id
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

    # Admin can delete any attachment
    if role == "admin":
        return True

    # Owning PM can delete attachments in their projects
    if (
        role == "project manager"
        and attachment.ticket.project.project_manager_id == current_user.id
    ):
        return True

    # Developer and Tester can delete their own uploads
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

    # Verify ticket access
    authorize_ticket_comment_access(
        db,
        ticket,
        current_user,
    )

    # Validate file before storing it
    original_filename = await validate_attachment(file)

    stored_filename = (
        f"{uuid.uuid4().hex}{Path(original_filename).suffix.lower()}"
    )

    UPLOAD_DIR.mkdir(
        parents=True,
        exist_ok=True,
    )

    destination = UPLOAD_DIR / stored_filename

    file_size = 0

    try:

        with destination.open("xb") as buffer:

            # Stream file in 1 MB chunks
            while chunk := await file.read(1024 * 1024):

                file_size += len(chunk)

                if file_size > MAX_FILE_SIZE:
                    raise HTTPException(
                        status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                        detail="File size cannot exceed 10 MB",
                    )

                buffer.write(chunk)

        # Reject empty files
        if file_size == 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Empty files cannot be uploaded",
            )

        # Create attachment metadata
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
        db.commit()
        db.refresh(attachment)

        return attachment

    except Exception:

        db.rollback()

        # Remove physical file if database operation fails
        if destination.exists():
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
            .where(TicketAttachment.ticket_id == ticket_id)
            .order_by(TicketAttachment.created_at.desc())
        ).all()
    )


def get_attachment_for_download(
    db: Session,
    attachment_id: int,
    current_user: User,
) -> tuple[TicketAttachment, Path]:

    attachment = get_attachment_or_404(
        db,
        attachment_id,
    )

    authorize_ticket_comment_access(
        db,
        attachment.ticket,
        current_user,
    )

    file_path = UPLOAD_DIR / attachment.stored_filename

    if not file_path.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Stored attachment file not found",
        )

    return attachment, file_path


def delete_ticket_attachment(
    db: Session,
    attachment_id: int,
    current_user: User,
) -> None:

    attachment = get_attachment_or_404(
        db,
        attachment_id,
    )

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

    file_path = UPLOAD_DIR / attachment.stored_filename

    try:

        db.delete(attachment)
        db.commit()

        if file_path.is_file():
            file_path.unlink()

    except Exception:
        db.rollback()
        raise
