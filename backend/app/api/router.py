
from fastapi import APIRouter

from app.api.routes import (
    auth,
    users,
    teams,
    projects,
    project_attachment,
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

# Project attachments
api_router.include_router(project_attachment.router)

# Tickets
api_router.include_router(ticket.router)

# Ticket comments and replies
api_router.include_router(ticket_comment_router)

# Ticket attachments
api_router.include_router(ticket_attachment.router)
