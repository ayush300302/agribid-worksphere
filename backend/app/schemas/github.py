from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class GitHubActivityResponse(BaseModel):
    id: int
    project_id: int | None
    project_key: str | None = None
    ticket_id: int | None
    ticket_key: str | None = None
    event_type: str
    repository: str
    branch: str | None
    commit_sha: str | None
    pr_number: int | None
    title: str
    author_name: str
    html_url: str | None
    status: str
    created_at: datetime


class GitHubActivitySummary(BaseModel):
    total_events: int
    pushes: int
    open_prs: int
    merged_prs: int
    linked_tickets: int


class GitHubActivityListResponse(BaseModel):
    items: list[GitHubActivityResponse]
    summary: GitHubActivitySummary


class GitHubSimulateRequest(BaseModel):
    event_type: Literal["push", "pull_request"] = "push"
    repository: str = Field(default="ayush300302/agribid-worksphere", min_length=3, max_length=255)
    branch: str = Field(default="feat/sprint-4", min_length=1, max_length=255)
    title: str = Field(min_length=3, max_length=500)
    author_name: str | None = Field(default=None, max_length=150)
    pr_number: int | None = None
    status: Literal["pushed", "opened", "merged", "closed"] = "pushed"
