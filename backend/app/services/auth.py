
from datetime import datetime, timedelta, timezone
import hashlib
import secrets
import smtplib
from email.message import EmailMessage

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.models.user import User
from app.models.role import Role
from app.models.refresh_token import RefreshToken
from app.models.password_reset_token import PasswordResetToken
from app.models.user_invitation import UserInvitation
from app.core.config import settings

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
    create_refresh_token,
    decode_refresh_token,
)


# ==========================================
# Authentication Helpers
# ==========================================

def unauthorized_refresh_token() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired refresh token",
    )


def get_refresh_token_expiry(payload: dict) -> datetime:
    """Get refresh-token expiry from its JWT payload."""

    exp = payload.get("exp")

    if exp is None:
        raise unauthorized_refresh_token()

    try:
        return datetime.fromtimestamp(exp, tz=timezone.utc)
    except (ValueError, TypeError, OverflowError):
        raise unauthorized_refresh_token()


# ==========================================
# 1. Public User Registration
# ==========================================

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

    try:
        db.add(new_user)
        db.commit()
        db.refresh(new_user)
    except SQLAlchemyError:
        db.rollback()
        raise

    return new_user


# ==========================================
# 2. Admin: Create User
# ==========================================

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

    is_invite = not user_data.password
    raw_password = user_data.password or secrets.token_urlsafe(32)

    new_user = User(
        full_name=user_data.full_name,
        email=str(user_data.email).strip().lower(),
        hashed_password=hash_password(raw_password),
        role_id=selected_role.id,
        is_active=not is_invite,
        account_status="Pending" if is_invite else "Active",
    )

    try:
        db.add(new_user)
        db.flush()
        if is_invite:
            from app.services.user_management import create_invitation_for_user

            create_invitation_for_user(db, new_user)
        db.commit()
        db.refresh(new_user)
    except SQLAlchemyError:
        db.rollback()
        raise

    return new_user


# ==========================================
# 3. Admin: Update User Status
# ==========================================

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
    user.account_status = "Active" if user_data.is_active else "Inactive"
    user.updated_at = datetime.now(timezone.utc)

    try:
        db.commit()
        db.refresh(user)
    except SQLAlchemyError:
        db.rollback()
        raise

    return user


# ==========================================
# 4. Admin: Update User Role
# ==========================================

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
    except SQLAlchemyError:
        db.rollback()
        raise

    return user


# ==========================================
# 5. User Login
# ==========================================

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
        detail = (
            "Your account invitation has not been accepted yet. Please check your email."
            if getattr(user, "account_status", None) == "Pending"
            else "Account is inactive"
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=detail,
        )

    user.last_login_at = datetime.now(timezone.utc)

    access_token = create_access_token(
        data={"sub": str(user.id)}
    )

    refresh_token = create_refresh_token(
        data={"sub": str(user.id)}
    )

    refresh_payload = decode_refresh_token(refresh_token)

    if refresh_payload is None:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not create refresh token",
        )

    refresh_record = RefreshToken(
        user_id=user.id,
        jti=refresh_payload["jti"],
        expires_at=get_refresh_token_expiry(refresh_payload),
    )

    try:
        db.add(refresh_record)
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not create authentication session",
        )

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
    }


# ==========================================
# 6. Refresh Access and Refresh Tokens
# ==========================================

def refresh_user_session(
    db: Session,
    refresh_token: str,
) -> dict:
    """Validate and rotate a refresh token."""

    payload = decode_refresh_token(refresh_token)

    if payload is None:
        raise unauthorized_refresh_token()

    user_id = payload.get("sub")
    jti = payload.get("jti")

    if not user_id or not jti:
        raise unauthorized_refresh_token()

    try:
        user_id = int(user_id)
    except (ValueError, TypeError):
        raise unauthorized_refresh_token()

    now = datetime.now(timezone.utc)

    # Lock the refresh-token record while rotating it.
    old_record = db.scalar(
        select(RefreshToken)
        .where(
            RefreshToken.jti == jti,
            RefreshToken.user_id == user_id,
        )
        .with_for_update()
    )

    if old_record is None or old_record.revoked_at is not None:
        raise unauthorized_refresh_token()

    # Check database expiry.
    record_expiry = old_record.expires_at

    if record_expiry.tzinfo is None:
        record_expiry = record_expiry.replace(
            tzinfo=timezone.utc
        )

    if record_expiry <= now:
        raise unauthorized_refresh_token()

    # Verify the account still exists and is active.
    user = db.scalar(
        select(User).where(User.id == user_id)
    )

    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is inactive or unavailable",
        )

    # Create replacement tokens.
    new_access_token = create_access_token(
        data={"sub": str(user.id)}
    )

    new_refresh_token = create_refresh_token(
        data={"sub": str(user.id)}
    )

    new_payload = decode_refresh_token(new_refresh_token)

    if new_payload is None:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not create refresh token",
        )

    new_record = RefreshToken(
        user_id=user.id,
        jti=new_payload["jti"],
        expires_at=get_refresh_token_expiry(new_payload),
    )

    # Revoke the old token and store the new one
    # in the same database transaction.
    old_record.revoked_at = now
    db.add(new_record)

    try:
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not refresh authentication session",
        )

    return {
        "access_token": new_access_token,
        "refresh_token": new_refresh_token,
        "token_type": "bearer",
    }


# ==========================================
# 7. User Logout
# ==========================================

def logout_user(
    db: Session,
    refresh_token: str | None,
) -> None:
    """Revoke the current refresh token."""

    if not refresh_token:
        return

    payload = decode_refresh_token(refresh_token)

    if payload is None:
        return

    jti = payload.get("jti")

    if not jti:
        return

    now = datetime.now(timezone.utc)

    record = db.scalar(
        select(RefreshToken)
        .where(
            RefreshToken.jti == jti,
        )
        .with_for_update()
    )

    if record is None or record.revoked_at is not None:
        return

    record.revoked_at = now

    try:
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not complete logout",
        )
def update_my_profile(
    db: Session,
    current_user: User,
    full_name: str,
) -> User:
    current_user.full_name = full_name.strip()
    db.commit()
    db.refresh(current_user)
    return current_user


def change_my_password(
    db: Session,
    current_user: User,
    current_password: str,
    new_password: str,
) -> dict:
    if not verify_password(current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        )

    if current_password == new_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be different from current password",
        )

    current_user.hashed_password = hash_password(new_password)
    db.commit()
    return {"message": "Password updated successfully"}


def _send_reset_email(to_email: str, reset_url: str) -> None:
    if settings.SMTP_HOST and settings.SMTP_USER and settings.SMTP_PASSWORD:
        msg = EmailMessage()
        msg["Subject"] = "AgriBid WorkSphere — Reset Your Password"
        msg["From"] = settings.SMTP_FROM_EMAIL or settings.SMTP_USER
        msg["To"] = to_email
        msg.set_content(
            f"Click the link below to reset your password (valid for 15 minutes):\n\n{reset_url}\n"
        )
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
            server.starttls()
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)
    else:
        print(f"[DEV PASSWORD RESET] {to_email} -> {reset_url}")


def request_password_reset(db: Session, email: str) -> dict:
    user = db.scalar(select(User).where(User.email == email.strip().lower()))
    if user and user.is_active:
        raw_token = secrets.token_urlsafe(32)
        token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
        expires_at = datetime.now(timezone.utc) + timedelta(minutes=15)

        db.add(
            PasswordResetToken(
                user_id=user.id,
                token_hash=token_hash,
                expires_at=expires_at,
            )
        )
        db.commit()

        reset_url = f"{settings.FRONTEND_URL.rstrip('/')}/reset-password?token={raw_token}"
        _send_reset_email(user.email, reset_url)

    return {
        "message": "If an account with that email exists, a password reset link has been sent."
    }


def reset_password(db: Session, token: str, new_password: str) -> dict:
    token_hash = hashlib.sha256(token.strip().encode("utf-8")).hexdigest()
    reset_row = db.scalar(
        select(PasswordResetToken).where(
            PasswordResetToken.token_hash == token_hash
        )
    )
    now = datetime.now(timezone.utc)

    if (
        not reset_row
        or reset_row.used_at is not None
        or reset_row.expires_at < now
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired password reset token",
        )

    user = db.scalar(select(User).where(User.id == reset_row.user_id))
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User account is unavailable",
        )

    if verify_password(new_password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You entered your old password. Please choose a new password.",
        )

    user.hashed_password = hash_password(new_password)
    reset_row.used_at = now
    for rt in db.scalars(
        select(RefreshToken).where(RefreshToken.user_id == user.id)
    ).all():
        rt.revoked = True

    db.commit()
    return {"message": "Password reset successfully. You can now sign in."}