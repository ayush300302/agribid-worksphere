
from datetime import datetime, timedelta, timezone
from uuid import uuid4

import jwt
from jwt.exceptions import InvalidTokenError
from pwdlib import PasswordHash

from app.core.config import settings


# ==========================================
# 1. Password Hashing
# ==========================================

password_hash = PasswordHash.recommended()


def hash_password(password: str) -> str:
    """Generate a secure password hash."""
    return password_hash.hash(password)


# ==========================================
# 2. Password Verification
# ==========================================

def verify_password(
    plain_password: str,
    hashed_password: str,
) -> bool:
    """Verify a password against its stored hash."""
    return password_hash.verify(
        plain_password,
        hashed_password,
    )


# ==========================================
# 3. Access Token Generation
# ==========================================

def create_access_token(data: dict) -> str:
    """Generate a signed JWT access token."""

    now = datetime.now(timezone.utc)

    to_encode = data.copy()

    expire = now + timedelta(
        minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES
    )

    to_encode.update({
        "token_type": "access",
        "jti": str(uuid4()),
        "iat": now,
        "exp": expire,
    })

    encoded_jwt = jwt.encode(
        to_encode,
        settings.SECRET_KEY,
        algorithm=settings.ALGORITHM,
    )

    return encoded_jwt


# ==========================================
# 4. Refresh Token Generation
# ==========================================

def create_refresh_token(data: dict) -> str:
    """Generate a signed JWT refresh token."""

    now = datetime.now(timezone.utc)

    to_encode = data.copy()

    expire = now + timedelta(
        days=settings.REFRESH_TOKEN_EXPIRE_DAYS
    )

    to_encode.update({
        "token_type": "refresh",
        "jti": str(uuid4()),
        "iat": now,
        "exp": expire,
    })

    encoded_jwt = jwt.encode(
        to_encode,
        settings.SECRET_KEY,
        algorithm=settings.ALGORITHM,
    )

    return encoded_jwt


# ==========================================
# 5. Access Token Verification
# ==========================================

def decode_access_token(token: str) -> dict | None:
    """Decode and verify an access token."""

    try:
        payload = jwt.decode(
            token,
            settings.SECRET_KEY,
            algorithms=[settings.ALGORITHM],
        )

        if payload.get("token_type") != "access":
            return None

        return payload

    except InvalidTokenError:
        return None


# ==========================================
# 6. Refresh Token Verification
# ==========================================

def decode_refresh_token(token: str) -> dict | None:
    """Decode and verify a refresh token."""

    try:
        payload = jwt.decode(
            token,
            settings.SECRET_KEY,
            algorithms=[settings.ALGORITHM],
        )

        if payload.get("token_type") != "refresh":
            return None

        return payload

    except InvalidTokenError:
        return None
