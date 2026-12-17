
from fastapi import APIRouter

from app.api.routes import (
    auth,
    users,
    teams,
    projects,
    project_attachment,
    ticket,
    ticket_attachment,
    notification,
    sprint,
    dashboard,
    search,
    reports,
    google_calendar,
    github,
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

# Notifications
api_router.include_router(notification.router)

# Sprints & Backlog
api_router.include_router(sprint.router)

# Dashboards
api_router.include_router(dashboard.router)

# Global Search
api_router.include_router(search.router)

# Reports & Analytics
api_router.include_router(reports.router)

# Google Calendar
api_router.include_router(google_calendar.router)

# GitHub Activity & Webhooks
api_router.include_router(github.router)