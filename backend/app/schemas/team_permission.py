
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class TeamPermissionCreate(BaseModel):
    user_id: int = Field(gt=0)
    permission: Literal["view", "manage"] = "view"


class TeamPermissionUpdate(BaseModel):
    permission: Literal["view", "manage"]


class TeamPermissionResponse(BaseModel):
    id: int
    team_id: int
    user_id: int
    permission: Literal["view", "manage"]
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
