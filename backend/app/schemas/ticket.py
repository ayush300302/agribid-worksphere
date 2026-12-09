
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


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
    due_date: date | None = None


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
    due_date: date | None = None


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
    assignee_id: int | None
    tester_id: int | None

    parent_ticket_id: int | None
    due_date: date | None
    completed_at: datetime | None
    completed_by_id: int | None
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
