from datetime import date, datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


TicketType = Literal[
    "Epic",
    "Story",
    "Task",
    "Subtask",
    "Bug",
    "Improvement",
    "Technical Debt",
]

TicketStatus = Literal[
    "Backlog",
    "To Do",
    "In Progress",
    "In Review",
    "Testing",
    "Done",
    "Blocked",
    "Reopened",
    "Cancelled",
]

TicketPriority = Literal[
    "Low",
    "Medium",
    "High",
    "Critical",
]


# ---------------------------------------------------------
# LABELS
# ---------------------------------------------------------

class LabelResponse(BaseModel):
    id: int
    name: str
    color: str | None = None

    model_config = ConfigDict(from_attributes=True)


# ---------------------------------------------------------
# CREATE TICKET
# ---------------------------------------------------------

class TicketCreate(BaseModel):
    project_id: int
    title: str = Field(min_length=1, max_length=200)
    description: str | None = None

    ticket_type: TicketType = "Task"
    status: TicketStatus = "Backlog"
    priority: TicketPriority = "Medium"

    assignee_id: int | None = None
    tester_id: int | None = None

    parent_ticket_id: int | None = None
    sprint_id: int | None = None
    start_date: date | None = None
    due_date: date | None = None
    estimated_effort: float | None = Field(default=None, ge=0)
    labels: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_dates(self):
        if self.start_date and self.due_date and self.due_date < self.start_date:
            raise ValueError("Due date cannot be earlier than start date")
        return self


# ---------------------------------------------------------
# UPDATE TICKET
# ---------------------------------------------------------

class TicketUpdate(BaseModel):
    title: str | None = Field(
        default=None,
        min_length=1,
        max_length=200,
    )
    description: str | None = None

    ticket_type: TicketType | None = None
    status: TicketStatus | None = None
    priority: TicketPriority | None = None

    assignee_id: int | None = None
    tester_id: int | None = None

    parent_ticket_id: int | None = None
    sprint_id: int | None = None
    start_date: date | None = None
    due_date: date | None = None
    estimated_effort: float | None = Field(default=None, ge=0)
    labels: list[str] | None = None


# ---------------------------------------------------------
# TICKET RESPONSE
# ---------------------------------------------------------

class TicketResponse(BaseModel):
    id: int
    project_id: int
    ticket_key: str

    title: str
    description: str | None

    ticket_type: TicketType
    status: TicketStatus
    priority: TicketPriority

    reporter_id: int
    reporter_name: str | None = None

    assignee_id: int | None
    assignee_name: str | None = None

    tester_id: int | None
    tester_name: str | None = None

    parent_ticket_id: int | None
    sprint_id: int | None = None
    sprint_name: str | None = None
    start_date: date | None
    due_date: date | None
    estimated_effort: float | None
    labels: list[LabelResponse] = Field(default_factory=list)
    comments_count: int = 0
    attachments_count: int = 0

    completed_at: datetime | None
    completed_by_id: int | None
    completed_by_name: str | None = None

    is_deleted: bool = False
    deleted_at: datetime | None = None
    deleted_by_id: int | None = None

    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


# ---------------------------------------------------------
# TICKET LIST RESPONSE
# ---------------------------------------------------------

class TicketListResponse(BaseModel):
    items: list[TicketResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


# ---------------------------------------------------------
# TICKET STATUS HISTORY RESPONSE
# ---------------------------------------------------------

class TicketStatusHistoryResponse(BaseModel):
    id: int
    ticket_id: int

    old_status: TicketStatus
    new_status: TicketStatus

    changed_by_id: int
    changed_by_name: str
    changed_by_email: str

    changed_at: datetime

    model_config = ConfigDict(from_attributes=True)


# ---------------------------------------------------------
# TICKET STATUS HISTORY LIST RESPONSE
# ---------------------------------------------------------

class TicketStatusHistoryListResponse(BaseModel):
    items: list[TicketStatusHistoryResponse]
    total: int


# ---------------------------------------------------------
# TICKET ASSIGNMENT HISTORY RESPONSE
# ---------------------------------------------------------

class TicketAssignmentHistoryResponse(BaseModel):
    id: int
    ticket_id: int

    old_assignee_id: int | None
    old_assignee_name: str | None

    new_assignee_id: int | None
    new_assignee_name: str | None

    old_tester_id: int | None
    old_tester_name: str | None

    new_tester_id: int | None
    new_tester_name: str | None

    changed_by_id: int
    changed_by_name: str
    changed_by_email: str

    changed_at: datetime


# ---------------------------------------------------------
# TICKET ASSIGNMENT HISTORY LIST RESPONSE
# ---------------------------------------------------------

class TicketAssignmentHistoryListResponse(BaseModel):
    items: list[TicketAssignmentHistoryResponse]
    total: int


# ---------------------------------------------------------
# TICKET ACTIVITY RESPONSE
# ---------------------------------------------------------

class TicketActivityResponse(BaseModel):
    id: int
    ticket_id: int

    user_id: int | None
    user_name: str | None
    user_email: str | None

    activity_type: str
    description: str

    activity_metadata: dict[str, Any] | None

    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


# ---------------------------------------------------------
# TICKET ACTIVITY LIST RESPONSE
# ---------------------------------------------------------

class TicketActivityListResponse(BaseModel):
    items: list[TicketActivityResponse]

    total: int
    page: int
    page_size: int
    total_pages: int


# ---------------------------------------------------------
# TICKET DELETE RESPONSE
# ---------------------------------------------------------

class TicketDeleteResponse(BaseModel):
    message: str
    ticket_id: int
    ticket_key: str
    deleted_at: datetime



# ---------------------------------------------------------
# TICKET DELETE RESPONSE
# ---------------------------------------------------------

class TicketDeleteResponse(BaseModel):
    message: str
    ticket_id: int
    ticket_key: str
    deleted_at: datetime