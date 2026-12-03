
from typing import Literal

from pydantic import BaseModel, EmailStr, Field


# Public registration request
class UserRegister(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


# Admin user creation request
class UserCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    role: Literal[
        "Admin",
        "Project Manager",
        "Developer",
        "Tester",
    ]


# Admin user status update
class UserStatusUpdate(BaseModel):
    is_active: bool


# Admin user role update
class UserRoleUpdate(BaseModel):
    role: Literal[
        "Admin",
        "Project Manager",
        "Developer",
        "Tester",
    ]


# Login request
class UserLogin(BaseModel):
    email: EmailStr
    password: str


# User response
class UserResponse(BaseModel):
    id: int
    full_name: str
    email: EmailStr
    role_id: int
    is_active: bool

    model_config = {
        "from_attributes": True
    }


# Login response
class TokenResponse(BaseModel):
    message: str = "Login successful"
