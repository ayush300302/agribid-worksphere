from datetime import date, datetime

from pydantic import BaseModel


class DashboardProjectSummary(BaseModel):
    id: int
    key: str
    name: str
    status: str
    total_tickets: int
    completed_tickets: int
    overdue_tickets: int
    completion_percentage: float


class DashboardTicketItem(BaseModel):
    id: int
    ticket_key: str
    title: str
    ticket_type: str
    status: str
    priority: str
    due_date: date | None
    project_id: int
    project_key: str
    assignee_name: str | None = None
    tester_name: str | None = None


class DashboardActivityItem(BaseModel):
    id: int
    ticket_id: int
    ticket_key: str
    user_name: str | None = None
    activity_type: str
    description: str
    created_at: datetime


class TeamDistributionItem(BaseModel):
    team_id: int
    team_name: str
    project_count: int
    active_ticket_count: int


class WorkloadItem(BaseModel):
    user_id: int
    user_name: str
    role: str
    assigned_count: int
    in_progress_count: int
    completed_count: int


class DashboardSummaryResponse(BaseModel):
    role: str
    metrics: dict[str, int | float]
    projects: list[DashboardProjectSummary]
    work_queue: list[DashboardTicketItem]
    upcoming_deadlines: list[DashboardTicketItem]
    recent_activities: list[DashboardActivityItem]
    team_distribution: list[TeamDistributionItem]
    team_workload: list[WorkloadItem]
