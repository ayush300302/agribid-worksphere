
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.user import User
from app.models.role import Role

from app.schemas.auth import (
    UserRegister,
    UserLogin,
    UserCreate,
    UserStatusUpdate,
    UserRoleUpdate,
)

from app.core.security import (
    hash_password,
    verify_password,
    create_access_token,
)


# Public registration: new users receive Developer role
def register_user(db: Session, user_data: UserRegister) -> User:

    existing_user = db.scalar(
        select(User).where(
            User.email == str(user_data.email)
        )
    )

    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already registered",
        )

    developer_role = db.scalar(
        select(Role).where(Role.name == "Developer")
    )

    if developer_role is None:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Default Developer role is not configured",
        )

    new_user = User(
        full_name=user_data.full_name,
        email=str(user_data.email),
        hashed_password=hash_password(user_data.password),
        role_id=developer_role.id,
        is_active=True,
    )

    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return new_user


# Admin: Create a new user with selected role
def create_user(db: Session, user_data: UserCreate) -> User:

    existing_user = db.scalar(
        select(User).where(
            User.email == str(user_data.email)
        )
    )

    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already registered",
        )

    selected_role = db.scalar(
        select(Role).where(Role.name == user_data.role)
    )

    if selected_role is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Selected role was not found",
        )

    new_user = User(
        full_name=user_data.full_name,
        email=str(user_data.email),
        hashed_password=hash_password(user_data.password),
        role_id=selected_role.id,
        is_active=True,
    )

    try:
        db.add(new_user)
        db.commit()
        db.refresh(new_user)
    except Exception:
        db.rollback()
        raise

    return new_user


# Admin: Activate or deactivate a user
def update_user_status(
    db: Session,
    user_id: int,
    user_data: UserStatusUpdate,
    current_user: User,
) -> User:

    user = db.get(User, user_id)

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    if user.id == current_user.id and not user_data.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot deactivate your own account",
        )

    user.is_active = user_data.is_active

    try:
        db.commit()
        db.refresh(user)
    except Exception:
        db.rollback()
        raise

    return user


# Admin: Change a user's role
def update_user_role(
    db: Session,
    user_id: int,
    user_data: UserRoleUpdate,
    current_user: User,
) -> User:

    user = db.get(User, user_id)

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    selected_role = db.scalar(
        select(Role).where(Role.name == user_data.role)
    )

    if selected_role is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Selected role was not found",
        )

    if user.id == current_user.id and selected_role.name != "Admin":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot remove your own Admin role",
        )

    user.role_id = selected_role.id

    try:
        db.commit()
        db.refresh(user)
    except Exception:
        db.rollback()
        raise

    return user


# User login
def login_user(db: Session, user_data: UserLogin) -> dict:

    user = db.scalar(
        select(User).where(
            User.email == str(user_data.email)
        )
    )

    if user is None or not verify_password(
        user_data.password,
        user.hashed_password,
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is inactive",
        )

    access_token = create_access_token(
        data={"sub": str(user.id)}
    )

    return {
        "access_token": access_token,
        "token_type": "bearer",
    }
