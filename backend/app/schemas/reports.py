from datetime import date
from pydantic import BaseModel


class ReportSummaryMetrics(BaseModel):
    total_tickets: int
    completed_tickets: int
    open_tickets: int
    overdue_tickets: int
    completion_rate: float


class CountBucket(BaseModel):
    label: str
    count: int


class SprintVelocityPoint(BaseModel):
    sprint_id: int
    sprint_name: str
    project_key: str
    status: str
    total_tickets: int
    completed_tickets: int
    total_effort: int
    completed_effort: int


class AssigneeWorkloadItem(BaseModel):
    user_id: int
    full_name: str
    role_name: str
    open_tickets: int
    in_progress_tickets: int
    completed_tickets: int
    overdue_tickets: int


class ProjectProgressItem(BaseModel):
    project_id: int
    project_key: str
    project_name: str
    total_tickets: int
    completed_tickets: int
    overdue_tickets: int
    completion_rate: float


class ReportsOverviewResponse(BaseModel):
    project_id: int | None = None
    start_date: date | None = None
    end_date: date | None = None
    summary: ReportSummaryMetrics
    by_status: list[CountBucket]
    by_priority: list[CountBucket]
    by_type: list[CountBucket]
    sprint_velocity: list[SprintVelocityPoint]
    assignee_workload: list[AssigneeWorkloadItem]
    project_progress: list[ProjectProgressItem]
