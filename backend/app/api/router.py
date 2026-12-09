
from fastapi import APIRouter

from app.api.routes import (
    auth,
    users,
    teams,
    projects,
    ticket,
    ticket_attachment,
)

from app.api.routes.ticket_comment import router as ticket_comment_router


api_router = APIRouter()

# Authentication
api_router.include_router(auth.router)

# Users
api_router.include_router(users.router)

# Teams
api_router.include_router(teams.router)

# Projects
api_router.include_router(projects.router)

# Tickets
api_router.include_router(ticket.router)

# Ticket comments and replies
api_router.include_router(ticket_comment_router)

# Ticket attachments
api_router.include_router(ticket_attachment.router)
