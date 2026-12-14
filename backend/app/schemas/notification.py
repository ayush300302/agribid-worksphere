from datetime import datetime

from pydantic import BaseModel, ConfigDict


class NotificationResponse(BaseModel):
    id: int
    user_id: int
    actor_id: int | None
    actor_name: str | None = None
    notification_type: str
    title: str
    message: str
    project_id: int | None
    project_key: str | None = None
    ticket_id: int | None
    ticket_key: str | None = None
    is_read: bool
    read_at: datetime | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class NotificationListResponse(BaseModel):
    items: list[NotificationResponse]
    total: int
    unread_count: int
    page: int
    page_size: int
    total_pages: int


class NotificationPreferenceResponse(BaseModel):
    notify_assignments: bool
    notify_status_changes: bool
    notify_comments_mentions: bool
    notify_deadlines: bool
    notify_project_updates: bool
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class NotificationPreferenceUpdate(BaseModel):
    notify_assignments: bool | None = None
    notify_status_changes: bool | None = None
    notify_comments_mentions: bool | None = None
    notify_deadlines: bool | None = None
    notify_project_updates: bool | None = None


class DeadlineReminderRunResponse(BaseModel):
    due_soon_created: int
    overdue_created: int
