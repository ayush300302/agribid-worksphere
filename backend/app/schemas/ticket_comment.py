
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class TicketCommentCreate(BaseModel):
    content: str = Field(
        min_length=1,
        max_length=5000,
    )
    parent_comment_id: int | None = None
    mention_user_ids: list[int] = Field(default_factory=list)


class TicketCommentUpdate(BaseModel):
    content: str = Field(
        min_length=1,
        max_length=5000,
    )
    mention_user_ids: list[int] | None = None


class TicketCommentMentionResponse(BaseModel):
    id: int
    mentioned_user_id: int
    mentioned_user_name: str

    model_config = ConfigDict(from_attributes=True)


class TicketCommentResponse(BaseModel):
    id: int
    ticket_id: int
    user_id: int
    author_name: str | None = None
    author_email: str | None = None
    parent_comment_id: int | None
    content: str
    is_edited: bool = False
    created_at: datetime
    updated_at: datetime
    mentions: list[TicketCommentMentionResponse] = Field(
        default_factory=list,
    )

    model_config = ConfigDict(from_attributes=True)
