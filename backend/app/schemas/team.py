
from datetime import datetime

from pydantic import BaseModel, Field, ConfigDict


# Create Team
class TeamCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    description: str | None = Field(default=None, max_length=1000)


# Team Response
class TeamResponse(BaseModel):
    id: int
    name: str
    description: str | None
    team_lead_id: int | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


# Add Member Request
class TeamMemberCreate(BaseModel):
    user_id: int = Field(gt=0)


# Detailed Team Member Response
class TeamMemberResponse(BaseModel):
    id: int
    team_id: int
    team_name: str
    user_id: int
    user_name: str
    email: str
    role: str
    is_team_lead: bool
    joined_at: datetime
    left_at: datetime | None
class TeamMemberRemovalResponse(BaseModel):
    id: int
    team_id: int
    user_id: int
    joined_at: datetime
    left_at: datetime

    model_config = ConfigDict(from_attributes=True)
class TeamLeadUpdate(BaseModel):
    user_id: int

class TeamUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    is_archived: bool | None = None