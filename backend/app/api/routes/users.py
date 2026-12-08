
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.dependencies import require_roles
from app.db.session import get_db
from app.models.user import User
from app.models.role import Role
from app.schemas.auth import (
    UserResponse,
    UserCreate,
    UserStatusUpdate,
    UserRoleUpdate,
)
from app.services.auth import (
    create_user,
    update_user_status,
    update_user_role,
)

router = APIRouter(
    prefix="/users",
    tags=["User Management"],
)


def serialize_user(user: User) -> dict:
    return {
        "id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "role_id": user.role_id,
        "role": user.role.name,
        "is_active": user.is_active,
    }


# Get all users (Admin only)
@router.get("/", response_model=list[UserResponse])
def get_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin")),
):
    users = db.scalars(
        select(User).order_by(User.id)
    ).all()

    return [serialize_user(user) for user in users]


# Get active Project Managers (Admin and Project Manager)
@router.get(
    "/project-managers",
    response_model=list[UserResponse],
)
def get_active_project_managers(
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles("Admin", "Project Manager")
    ),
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


# Create a new user (Admin only)
@router.post("/", response_model=UserResponse, status_code=201)
def create_new_user(
    user_data: UserCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin")),
):
    user = create_user(db, user_data)
    return serialize_user(user)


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
