
from datetime import datetime
from typing import Literal

from pydantic import (
    BaseModel,
    EmailStr,
    Field,
    field_validator,
)


# ==========================================
# Public Registration Request
# ==========================================

class UserRegister(BaseModel):
    full_name: str = Field(
        min_length=2,
        max_length=150,
    )

    email: EmailStr

    password: str = Field(
        min_length=8,
        max_length=128,
    )


# ==========================================
# Admin User Creation Request
# ==========================================

class UserCreate(BaseModel):
    full_name: str = Field(
        min_length=2,
        max_length=150,
    )

    email: EmailStr

    password: str | None = Field(
        default=None,
        min_length=8,
        max_length=128,
    )

    role: Literal[
        "Admin",
        "Project Manager",
        "Developer",
        "Tester",
    ]


# ==========================================
# User Status Update
# ==========================================

class UserStatusUpdate(BaseModel):
    is_active: bool


# ==========================================
# User Role Update
# ==========================================

class UserRoleUpdate(BaseModel):
    role: Literal[
        "Admin",
        "Project Manager",
        "Developer",
        "Tester",
    ]


# ==========================================
# Login Request
# ==========================================

class UserLogin(BaseModel):
    email: EmailStr
    password: str


# ==========================================
# User Response
# ==========================================

class UserResponse(BaseModel):
    id: int
    full_name: str
    email: EmailStr
    role_id: int
    role: str
    is_active: bool
    account_status: str = "Active"
    created_at: datetime | None = None
    updated_at: datetime | None = None
    last_login_at: datetime | None = None

    @field_validator("role", mode="before")
    @classmethod
    def extract_role_name(cls, value):
        if hasattr(value, "name"):
            return value.name

        return value

    model_config = {
        "from_attributes": True,
    }


class UserUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=150)
    email: EmailStr | None = None
    role: Literal[
        "Admin",
        "Project Manager",
        "Developer",
        "Tester",
    ] | None = None
    account_status: Literal["Active", "Inactive", "Pending"] | None = None


class AcceptInviteRequest(BaseModel):
    token: str = Field(min_length=10)
    new_password: str = Field(
        min_length=8,
        max_length=128,
    )


# ==========================================
# Login Response
# ==========================================

class TokenResponse(BaseModel):
    message: str = "Login successful"

# ==========================================
# Profile & Password Update Requests
# ==========================================

class ProfileUpdateRequest(BaseModel):
    full_name: str = Field(
        min_length=2,
        max_length=150,
    )


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1)
    new_password: str = Field(
        min_length=8,
        max_length=128,
    )


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=10)
    new_password: str = Field(
        min_length=8,
        max_length=128,
    )