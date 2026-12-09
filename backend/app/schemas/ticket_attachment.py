
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class TicketAttachmentResponse(BaseModel):
    id: int
    ticket_id: int
    uploaded_by_id: int
    filename: str
    content_type: str | None
    file_size: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
