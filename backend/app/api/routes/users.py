from typing import Any

from fastapi import APIRouter, Body, Depends, File, UploadFile
from fastapi.responses import StreamingResponse
import io
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.dependencies import require_roles
from app.db.session import get_db
from app.models.role import Role
from app.models.user import User
from app.schemas.auth import (
    UserCreate,
    UserResponse,
    UserRoleUpdate,
    UserStatusUpdate,
    UserUpdate,
)
from app.services.auth import (
    create_user,
    update_user_role,
    update_user_status,
)
from app.services.user_management import (
    confirm_users_import,
    export_users_excel,
    get_user_detail,
    preview_users_excel,
    resend_user_invitation,
    serialize_user_full,
    update_user_admin,
)

router = APIRouter(
    prefix="/users",
    tags=["User Management"],
)


def serialize_user(user: User) -> dict:
    return serialize_user_full(user)


# Get all users (Admin only)
@router.get("/", response_model=list[UserResponse])
def get_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin")),
):
    users = db.scalars(select(User).order_by(User.id)).all()
    return [serialize_user(user) for user in users]


# Get active Project Managers (Admin and Project Manager)
@router.get(
    "/project-managers",
    response_model=list[UserResponse],
)
def get_active_project_managers(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin", "Project Manager")),
):
    users = db.scalars(
        select(User)
        .join(Role, User.role_id == Role.id)
        .where(
            Role.name == "Project Manager",
            User.is_active.is_(True),
        )
        .order_by(User.full_name)
    ).all()
    return [serialize_user(user) for user in users]


# Export users to Excel (Admin only)
@router.get("/export")
def export_users_to_excel(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin")),
):
    data = export_users_excel(db)
    return StreamingResponse(
        io.BytesIO(data),
        media_type=(
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        ),
        headers={
            "Content-Disposition": 'attachment; filename="worksphere_users.xlsx"'
        },
    )


# Preview Excel import without writing to DB (Admin only)
@router.post("/import/preview")
async def preview_import_users(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin")),
):
    content = await file.read()
    return preview_users_excel(db, content)


# Confirm Excel import in a single transaction (Admin only)
@router.post("/import/confirm")
def confirm_import_users(
    payload: dict[str, Any] = Body(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin")),
):
    rows = payload.get("rows", [])
    send_invites = bool(payload.get("send_invites", True))
    return confirm_users_import(
        db=db,
        rows=rows,
        current_user=current_user,
        send_invites=send_invites,
    )


# Create a new user (Admin only)
@router.post("/", response_model=UserResponse, status_code=201)
def create_new_user(
    user_data: UserCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin")),
):
    user = create_user(db, user_data)
    return serialize_user(user)


# Get full user details with teams & projects (Admin only)
@router.get("/{user_id}")
def get_single_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin")),
):
    return get_user_detail(db, user_id)


# Edit full user details (Admin only)
@router.patch("/{user_id}", response_model=UserResponse)
def edit_user_details(
    user_id: int,
    user_data: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin")),
):
    user = update_user_admin(db, user_id, user_data, current_user)
    return serialize_user(user)


# Resend invitation email for Pending user (Admin only)
@router.post("/{user_id}/resend-invite")
def resend_invite(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin")),
):
    return resend_user_invitation(db, user_id)


# Activate or deactivate a user (Admin only)
@router.patch("/{user_id}/status", response_model=UserResponse)
def change_user_status(
    user_id: int,
    user_data: UserStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin")),
):
    user = update_user_status(db, user_id, user_data, current_user)
    return serialize_user(user)


# Change a user's role (Admin only)
@router.patch("/{user_id}/role", response_model=UserResponse)
def change_user_role(
    user_id: int,
    user_data: UserRoleUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin")),
):
    user = update_user_role(db, user_id, user_data, current_user)
    return serialize_user(user)
