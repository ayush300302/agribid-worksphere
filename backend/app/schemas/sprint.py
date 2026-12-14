from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


SprintStatus = Literal["Planning", "Active", "Completed"]


class SprintCreate(BaseModel):
    project_id: int = Field(gt=0)
    name: str = Field(min_length=2, max_length=120)
    goal: str | None = Field(default=None, max_length=2000)
    start_date: date | None = None
    end_date: date | None = None

    @model_validator(mode="after")
    def validate_dates(self):
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("End date cannot be earlier than start date")
        return self


class SprintUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    goal: str | None = Field(default=None, max_length=2000)
    start_date: date | None = None
    end_date: date | None = None


class SprintTicketMembershipRequest(BaseModel):
    ticket_ids: list[int] = Field(min_length=1)


class SprintCompleteRequest(BaseModel):
    incomplete_action: Literal["move_to_backlog", "move_to_sprint"] = (
        "move_to_backlog"
    )
    target_sprint_id: int | None = None


class SprintResponse(BaseModel):
    id: int
    project_id: int
    project_key: str | None = None
    project_name: str | None = None
    name: str
    goal: str | None = None
    start_date: date | None = None
    end_date: date | None = None
    status: SprintStatus
    created_by_id: int
    created_by_name: str | None = None
    started_at: datetime | None = None
    completed_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
    total_tickets: int = 0
    completed_tickets: int = 0
    pending_tickets: int = 0
    progress_percentage: float = 0.0

    model_config = ConfigDict(from_attributes=True)
