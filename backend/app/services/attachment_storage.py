import logging
import uuid
import zipfile
from pathlib import Path

from fastapi import HTTPException, UploadFile, status
from fastapi.responses import FileResponse


logger = logging.getLogger(__name__)


# ---------------------------------------------------------
# STORAGE CONFIGURATION
# ---------------------------------------------------------

BASE_DIR = Path(__file__).resolve().parents[2]
UPLOAD_DIR = BASE_DIR / "uploads"


# ---------------------------------------------------------
# UPLOAD RESTRICTIONS
# ---------------------------------------------------------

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


PREVIEWABLE_CONTENT_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "application/pdf",
}


# ---------------------------------------------------------
# EXPECTED MIME TYPES
# ---------------------------------------------------------

EXPECTED_CONTENT_TYPES = {
    ".pdf": {"application/pdf"},
    ".png": {"image/png"},
    ".jpg": {"image/jpeg"},
    ".jpeg": {"image/jpeg"},
    ".gif": {"image/gif"},
    ".webp": {"image/webp"},
    ".txt": {"text/plain"},
    ".csv": {
        "text/csv",
        "application/csv",
        "text/plain",
        "application/vnd.ms-excel",
    },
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


# ---------------------------------------------------------
# FILE SIGNATURES (MAGIC BYTES)
# ---------------------------------------------------------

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


# ---------------------------------------------------------
# OFFICE DOCUMENT VALIDATION
# ---------------------------------------------------------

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
    """Validate ZIP archives and modern Office document structures."""
    try:
        file.file.seek(0)

        with zipfile.ZipFile(file.file) as archive:
            corrupted_file = archive.testzip()

            if corrupted_file is not None:
                raise ValueError("Corrupted ZIP archive")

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


async def validate_upload(file: UploadFile) -> str:
    """Validate filename, extension, MIME type, and actual file signature."""
    filename = Path(file.filename or "").name.strip()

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

    extension = Path(filename).suffix.lower()

    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File type is not allowed",
        )

    content_type = (file.content_type or "").lower()

    if content_type not in EXPECTED_CONTENT_TYPES[extension]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File content type does not match its extension",
        )

    header = await file.read(16)
    await file.seek(0)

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

    if extension == ".webp":
        if (
            len(header) < 12
            or header[:4] != b"RIFF"
            or header[8:12] != b"WEBP"
        ):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid WEBP file signature",
            )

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

    if extension in OFFICE_PACKAGE_FILES or extension == ".zip":
        validate_zip_archive(file, extension)

    return filename


async def save_upload_to_disk(
    file: UploadFile,
    original_filename: str,
) -> tuple[str, Path, int]:
    """Write validated upload to UPLOAD_DIR with generated filename and size check."""
    stored_filename = f"{uuid.uuid4().hex}{Path(original_filename).suffix.lower()}"

    UPLOAD_DIR.mkdir(
        parents=True,
        exist_ok=True,
    )

    destination = UPLOAD_DIR / stored_filename
    file_size = 0

    try:
        with destination.open("xb") as buffer:
            while chunk := await file.read(1024 * 1024):
                file_size += len(chunk)

                if file_size > MAX_FILE_SIZE:
                    raise HTTPException(
                        status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                        detail="File size cannot exceed 10 MB",
                    )

                buffer.write(chunk)

        if file_size == 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Empty files cannot be uploaded",
            )

        return stored_filename, destination, file_size

    except Exception:
        if destination.exists():
            destination.unlink()
        raise


def resolve_stored_file(stored_filename: str) -> Path:
    """Resolve stored attachment path safely inside UPLOAD_DIR."""
    upload_root = UPLOAD_DIR.resolve()
    file_path = (upload_root / Path(stored_filename).name).resolve()

    if file_path.parent != upload_root or not file_path.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Stored attachment file not found",
        )

    return file_path


def build_attachment_file_response(
    file_path: Path,
    filename: str,
    content_type: str | None,
    inline: bool = False,
) -> FileResponse:
    """Build an inline preview or attachment download FileResponse."""
    media_type = content_type or "application/octet-stream"

    if inline:
        if media_type.lower() not in PREVIEWABLE_CONTENT_TYPES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Inline preview is only supported for images and PDFs",
            )

        safe_filename = Path(filename).name.replace('"', "")
        return FileResponse(
            path=file_path,
            media_type=media_type,
            headers={
                "Content-Disposition": f'inline; filename="{safe_filename}"',
            },
        )

    return FileResponse(
        path=file_path,
        filename=Path(filename).name,
        media_type=media_type,
    )
