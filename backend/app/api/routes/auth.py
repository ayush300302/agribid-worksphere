
from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.user import User
from app.schemas.auth import (
    UserRegister,
    UserLogin,
    UserResponse,
    TokenResponse,
)
from app.services.auth import register_user, login_user
from app.api.dependencies import get_current_user


# Initialize Authentication Router
router = APIRouter(
    prefix="/auth",
    tags=["Authentication"],
)


# User Registration
@router.post(
    "/register",
    response_model=UserResponse,
)
def register(
    user_data: UserRegister,
    db: Session = Depends(get_db),
):
    return register_user(db, user_data)


# User Login
@router.post(
    "/login",
    response_model=TokenResponse,
)
def login(
    user_data: UserLogin,
    response: Response,
    db: Session = Depends(get_db),
):
    token_data = login_user(db, user_data)

    response.set_cookie(
        key="access_token",
        value=token_data["access_token"],
        httponly=True,
        secure=False,  # True in production with HTTPS
        samesite="lax",
        max_age=30 * 60,
        path="/",
    )

    return TokenResponse(
        message="Login successful",
    )


# Get Current Authenticated User
@router.get(
    "/me",
    response_model=UserResponse,
)
def get_me(
    current_user: User = Depends(get_current_user),
):
    return current_user


# User Logout
@router.post("/logout")
def logout(response: Response):
    response.delete_cookie(
        key="access_token",
        path="/",
        httponly=True,
        secure=False,  # True in production with HTTPS
        samesite="lax",
    )

    return {
        "message": "Logout successful",
    }
