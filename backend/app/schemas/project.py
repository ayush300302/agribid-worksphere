
from datetime import date, datetime

from pydantic import BaseModel, Field, ConfigDict, model_validator


# Create Project
class ProjectCreate(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    key: str = Field(min_length=2, max_length=20)
    description: str | None = Field(default=None, max_length=5000)
    icon: str | None = Field(default=None, max_length=500)
    project_manager_id: int = Field(gt=0)
    team_id: int = Field(gt=0)
    start_date: date | None = None
    end_date: date | None = None
    status: str = "Planning"
    visibility: str | None = None

    @model_validator(mode="after")
    def validate_dates(self):
        if (
            self.start_date
            and self.end_date
            and self.end_date < self.start_date
        ):
            raise ValueError("End date cannot be earlier than start date")

        if self.status not in {
            "Planning",
            "Active",
            "On Hold",
            "Completed",
            "Archived",
        }:
            raise ValueError("Invalid project status")

        return self


# Update Project
class ProjectUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=150)
    key: str | None = Field(default=None, min_length=2, max_length=20)
    description: str | None = Field(default=None, max_length=5000)
    icon: str | None = Field(default=None, max_length=500)
    project_manager_id: int | None = Field(default=None, gt=0)
    team_id: int | None = Field(default=None, gt=0)
    start_date: date | None = None
    end_date: date | None = None
    status: str | None = None
    visibility: str | None = None

    @model_validator(mode="after")
    def validate_dates_and_status(self):
        if (
            self.start_date
            and self.end_date
            and self.end_date < self.start_date
        ):
            raise ValueError("End date cannot be earlier than start date")

        if self.status is not None and self.status not in {
            "Planning",
            "Active",
            "On Hold",
            "Completed",
            "Archived",
        }:
            raise ValueError("Invalid project status")

        return self


# Project Response
class ProjectResponse(BaseModel):
    id: int
    name: str
    key: str
    description: str | None
    icon: str | None
    project_manager_id: int
    project_manager_name: str | None = None
    team_id: int
    team_name: str | None = None
    start_date: date | None
    end_date: date | None
    status: str
    visibility: str | None
    created_at: datetime
    can_create_tickets: bool = True

    model_config = ConfigDict(from_attributes=True)


# Project Activity Item for Overview
class ProjectRecentActivityItem(BaseModel):
    id: int
    ticket_id: int
    ticket_key: str
    user_id: int | None
    user_name: str | None
    activity_type: str
    description: str
    created_at: datetime


# Project Overview / Statistics Summary
class ProjectOverviewResponse(BaseModel):
    project: ProjectResponse
    member_count: int
    attachment_count: int
    total_tickets: int
    completed_tickets: int
    pending_tickets: int
    overdue_tickets: int
    completion_percentage: float
    tickets_by_status: dict[str, int]
    tickets_by_priority: dict[str, int]
    tickets_by_type: dict[str, int]
    recent_activities: list[ProjectRecentActivityItem]


# Add Project Member Request
class ProjectMemberCreate(BaseModel):
    user_id: int = Field(gt=0)
    can_create_tickets: bool = False


# Update Project Member Ticket Creation Permission Request
class ProjectMemberPermissionUpdate(BaseModel):
    can_create_tickets: bool


# Project Member Response
class ProjectMemberResponse(BaseModel):
    id: int
    project_id: int
    user_id: int

    # These fields are populated by the GET project members endpoint.
    # They remain optional for the POST add-member endpoint.
    user_name: str | None = None
    email: str | None = None
    role: str | None = None
    can_create_tickets: bool = False

    joined_at: datetime
    left_at: datetime | None

    model_config = ConfigDict(from_attributes=True)


# Remove Project Member Response
class ProjectMemberRemovalResponse(BaseModel):
    id: int
    project_id: int
    user_id: int
    joined_at: datetime
    left_at: datetime

    model_config = ConfigDict(from_attributes=True)
