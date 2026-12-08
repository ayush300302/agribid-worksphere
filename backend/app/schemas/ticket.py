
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
    "Blocked",
    "In Review",
    "Testing",
    "Done",
]

TicketPriority = Literal[
    "Low",
    "Medium",
    "High",
    "Critical",
]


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


class TicketResponse(BaseModel):
    id: int
    project_id: int
    ticket_key: str

    title: str
    description: str | None

    ticket_type: str
    status: str
    priority: str

    reporter_id: int
    assignee_id: int | None
    tester_id: int | None

    parent_ticket_id: int | None
    due_date: date | None

    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TicketListResponse(BaseModel):
    items: list[TicketResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
