
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.dependencies import require_roles
from app.db.session import get_db

from app.models.user import User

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


# Admin-only: Get all users
@router.get(
    "/",
    response_model=list[UserResponse],
)
def get_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin")),
):
    users = db.scalars(
        select(User).order_by(User.id)
    ).all()

    return users


# Admin-only: Create a new user
@router.post(
    "/",
    response_model=UserResponse,
    status_code=201,
)
def create_new_user(
    user_data: UserCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin")),
):
    return create_user(db, user_data)


# Admin-only: Activate or deactivate a user
@router.patch(
    "/{user_id}/status",
    response_model=UserResponse,
)
def change_user_status(
    user_id: int,
    user_data: UserStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin")),
):
    return update_user_status(
        db,
        user_id,
        user_data,
        current_user,
    )


# Admin-only: Change a user's role
@router.patch(
    "/{user_id}/role",
    response_model=UserResponse,
)
def change_user_role(
    user_id: int,
    user_data: UserRoleUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin")),
):
    return update_user_role(
        db,
        user_id,
        user_data,
        current_user,
    )
