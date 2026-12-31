
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.core.config import settings

from app.models.user import User

from app.schemas.auth import (
    UserRegister,
    UserLogin,
    UserResponse,
    TokenResponse,
    ProfileUpdateRequest,
    ChangePasswordRequest,
    ForgotPasswordRequest,
    ResetPasswordRequest,
    AcceptInviteRequest,
)

from app.services.auth import (
    register_user,
    login_user,
    refresh_user_session,
    logout_user,
    update_my_profile,
    change_my_password,
    request_password_reset,
    reset_password,
)
from app.services.user_management import accept_user_invitation

from app.api.dependencies import get_current_user


router = APIRouter(
    prefix="/auth",
    tags=["Authentication"],
)


# ==========================================
# Cookie Configuration
# ==========================================

ACCESS_COOKIE_NAME = "access_token"
REFRESH_COOKIE_NAME = "refresh_token"

ACCESS_COOKIE_MAX_AGE = (
    settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60
)

REFRESH_COOKIE_MAX_AGE = (
    settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60
)

# Keep False for local HTTP development.
# Enable True in production with HTTPS.
SECURE_COOKIES = False


# ==========================================
# Set Authentication Cookies
# ==========================================

def set_auth_cookies(
    response: Response,
    access_token: str,
    refresh_token: str,
) -> None:

    response.set_cookie(
        key=ACCESS_COOKIE_NAME,
        value=access_token,
        httponly=True,
        secure=SECURE_COOKIES,
        samesite="lax",
        max_age=ACCESS_COOKIE_MAX_AGE,
        path="/",
    )

    response.set_cookie(
        key=REFRESH_COOKIE_NAME,
        value=refresh_token,
        httponly=True,
        secure=SECURE_COOKIES,
        samesite="lax",
        max_age=REFRESH_COOKIE_MAX_AGE,
        path="/",
    )


# ==========================================
# Clear Authentication Cookies
# ==========================================

def clear_auth_cookies(response: Response) -> None:

    response.delete_cookie(
        key=ACCESS_COOKIE_NAME,
        path="/",
        httponly=True,
        secure=SECURE_COOKIES,
        samesite="lax",
    )

    response.delete_cookie(
        key=REFRESH_COOKIE_NAME,
        path="/",
        httponly=True,
        secure=SECURE_COOKIES,
        samesite="lax",
    )


# ==========================================
# Register
# ==========================================

@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
)
def register(
    user_data: UserRegister,
    db: Session = Depends(get_db),
):
    return register_user(db, user_data)


# ==========================================
# Login
# ==========================================

@router.post(
    "/login",
    response_model=TokenResponse,
)
def login(
    user_data: UserLogin,
    response: Response,
    db: Session = Depends(get_db),
):

    tokens = login_user(db, user_data)

    set_auth_cookies(
        response=response,
        access_token=tokens["access_token"],
        refresh_token=tokens["refresh_token"],
    )

    return TokenResponse(
        message="Login successful"
    )


# ==========================================
# Refresh Access Token
# ==========================================

@router.post(
    "/refresh",
    response_model=TokenResponse,
)
def refresh(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):

    refresh_token = request.cookies.get(
        REFRESH_COOKIE_NAME
    )

    if not refresh_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token missing",
        )

    tokens = refresh_user_session(
        db=db,
        refresh_token=refresh_token,
    )

    set_auth_cookies(
        response=response,
        access_token=tokens["access_token"],
        refresh_token=tokens["refresh_token"],
    )

    return TokenResponse(
        message="Token refreshed successfully"
    )


# ==========================================
# Current Authenticated User
# ==========================================

@router.get(
    "/me",
    response_model=UserResponse,
)
def get_me(
    current_user: User = Depends(get_current_user),
):
    return current_user


# ==========================================
# Logout
# ==========================================

@router.post(
    "/logout",
    response_model=TokenResponse,
)
def logout(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):

    refresh_token = request.cookies.get(
        REFRESH_COOKIE_NAME
    )

    logout_user(
        db=db,
        refresh_token=refresh_token,
    )

    clear_auth_cookies(response)

    return TokenResponse(
        message="Logout successful"
    )
@router.patch("/me", response_model=UserResponse)
def update_current_user_profile(
    data: ProfileUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return update_my_profile(
        db=db,
        current_user=current_user,
        full_name=data.full_name,
    )


@router.post("/change-password")
def change_current_user_password(
    data: ChangePasswordRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return change_my_password(
        db=db,
        current_user=current_user,
        current_password=data.current_password,
        new_password=data.new_password,
    )


@router.post("/forgot-password")
def forgot_password(
    data: ForgotPasswordRequest,
    db: Session = Depends(get_db),
):
    return request_password_reset(db=db, email=data.email)


@router.post("/reset-password")
def confirm_reset_password(
    data: ResetPasswordRequest,
    db: Session = Depends(get_db),
):
    return reset_password(
        db=db,
        token=data.token,
        new_password=data.new_password,
    )


@router.post("/accept-invite")
def confirm_accept_invite(
    data: AcceptInviteRequest,
    db: Session = Depends(get_db),
):
    return accept_user_invitation(
        db=db,
        token=data.token,
        new_password=data.new_password,
    )