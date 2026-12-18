
from datetime import datetime

from pydantic import BaseModel, Field, ConfigDict


# Create Team
class TeamCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    description: str | None = Field(default=None, max_length=5000)
    project_manager_id: int = Field(gt=0)


# Lightweight active member preview for Team directory rows
class TeamMemberSummary(BaseModel):
    user_id: int
    full_name: str
    email: str
    role: str
    is_team_lead: bool = False


# Team Response
class TeamResponse(BaseModel):
    id: int
    name: str
    description: str | None
    team_lead_id: int | None
    team_lead_name: str | None = None
    project_manager_id: int | None
    project_manager_name: str | None = None
    is_archived: bool = False
    is_member: bool = False
    project_count: int = 0
    members_preview: list[TeamMemberSummary] = Field(default_factory=list)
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


# Team Member Removal Response
class TeamMemberRemovalResponse(BaseModel):
    id: int
    team_id: int
    user_id: int
    joined_at: datetime
    left_at: datetime

    model_config = ConfigDict(from_attributes=True)


# Update Team Lead
class TeamLeadUpdate(BaseModel):
    user_id: int


# Update Team
class TeamUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    is_archived: bool | None = None
    project_manager_id: int | None = Field(default=None, gt=0)
