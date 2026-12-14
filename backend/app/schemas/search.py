from pydantic import BaseModel


class SearchTicketItem(BaseModel):
    id: int
    ticket_key: str
    title: str
    ticket_type: str
    status: str
    priority: str
    project_id: int
    project_key: str


class SearchProjectItem(BaseModel):
    id: int
    key: str
    name: str
    status: str


class SearchTeamItem(BaseModel):
    id: int
    name: str
    description: str | None = None


class SearchUserItem(BaseModel):
    id: int
    full_name: str
    email: str
    role: str | None = None


class GlobalSearchResponse(BaseModel):
    query: str
    tickets: list[SearchTicketItem]
    projects: list[SearchProjectItem]
    teams: list[SearchTeamItem]
    users: list[SearchUserItem]
