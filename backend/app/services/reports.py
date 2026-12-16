import csv
import io
from collections import Counter, defaultdict
from datetime import date

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models.project import Project
from app.models.project_member import ProjectMember
from app.models.sprint import Sprint
from app.models.ticket import Ticket
from app.models.user import User


def _accessible_project_ids(db: Session, current_user: User) -> list[int] | None:
    """Return None for Admin (all projects), or accessible project IDs for other roles."""
    role = current_user.role.name.lower()
    if role == "admin":
        return None
    if role == "project manager":
        return list(
            db.scalars(
                select(Project.id).where(Project.project_manager_id == current_user.id)
            ).all()
        )
    return list(
        db.scalars(
            select(ProjectMember.project_id).where(
                ProjectMember.user_id == current_user.id
            )
        ).all()
    )


def _load_filtered_tickets(
    db: Session,
    current_user: User,
    project_id: int | None = None,
    start_date: date | None = None,
    end_date: date | None = None,
) -> list[Ticket]:
    allowed_ids = _accessible_project_ids(db, current_user)
    if allowed_ids is not None:
        if project_id is not None and project_id not in allowed_ids:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have access to this project's reports",
            )
        if not allowed_ids:
            return []

    stmt = (
        select(Ticket)
        .options(
            selectinload(Ticket.project),
            selectinload(Ticket.assignee).selectinload(User.role),
        )
        .where(Ticket.is_deleted.is_(False))
    )

    if project_id is not None:
        stmt = stmt.where(Ticket.project_id == project_id)
    elif allowed_ids is not None:
        stmt = stmt.where(Ticket.project_id.in_(allowed_ids))

    if start_date is not None:
        stmt = stmt.where(Ticket.created_at >= start_date)
    if end_date is not None:
        stmt = stmt.where(Ticket.created_at <= end_date)

    return list(db.scalars(stmt.order_by(Ticket.id.desc())).all())


def get_reports_overview(
    db: Session,
    current_user: User,
    project_id: int | None = None,
    start_date: date | None = None,
    end_date: date | None = None,
) -> dict:
    tickets = _load_filtered_tickets(
        db=db,
        current_user=current_user,
        project_id=project_id,
        start_date=start_date,
        end_date=end_date,
    )
    today = date.today()

    total = len(tickets)
    completed = sum(1 for t in tickets if t.status == "Done")
    open_count = sum(1 for t in tickets if t.status not in ("Done", "Cancelled"))
    overdue = sum(
        1
        for t in tickets
        if t.due_date is not None
        and t.due_date < today
        and t.status not in ("Done", "Cancelled")
    )
    completion_rate = round((completed / total) * 100, 1) if total > 0 else 0.0

    status_counts = Counter(t.status for t in tickets)
    priority_counts = Counter(t.priority for t in tickets)
    type_counts = Counter(t.ticket_type for t in tickets)

    # Assignee workload
    workload_map: dict[int, dict] = {}
    for t in tickets:
        if not t.assignee_id or not t.assignee:
            continue
        entry = workload_map.setdefault(
            t.assignee_id,
            {
                "user_id": t.assignee.id,
                "full_name": t.assignee.full_name,
                "role_name": t.assignee.role.name if t.assignee.role else "Member",
                "open_tickets": 0,
                "in_progress_tickets": 0,
                "completed_tickets": 0,
                "overdue_tickets": 0,
            },
        )
        if t.status == "Done":
            entry["completed_tickets"] += 1
        elif t.status != "Cancelled":
            entry["open_tickets"] += 1
            if t.status in ("In Progress", "In Review", "Testing"):
                entry["in_progress_tickets"] += 1
            if t.due_date is not None and t.due_date < today:
                entry["overdue_tickets"] += 1

    # Project progress
    project_map: dict[int, dict] = {}
    for t in tickets:
        if not t.project:
            continue
        p = project_map.setdefault(
            t.project.id,
            {
                "project_id": t.project.id,
                "project_key": t.project.key,
                "project_name": t.project.name,
                "total_tickets": 0,
                "completed_tickets": 0,
                "overdue_tickets": 0,
            },
        )
        p["total_tickets"] += 1
        if t.status == "Done":
            p["completed_tickets"] += 1
        elif (
            t.due_date is not None
            and t.due_date < today
            and t.status not in ("Done", "Cancelled")
        ):
            p["overdue_tickets"] += 1

    project_progress = [
        {
            **item,
            "completion_rate": (
                round((item["completed_tickets"] / item["total_tickets"]) * 100, 1)
                if item["total_tickets"] > 0
                else 0.0
            ),
        }
        for item in sorted(
            project_map.values(), key=lambda x: x["total_tickets"], reverse=True
        )
    ]

    # Sprint velocity
    allowed_ids = _accessible_project_ids(db, current_user)
    sprint_stmt = select(Sprint).options(selectinload(Sprint.project))
    if project_id is not None:
        sprint_stmt = sprint_stmt.where(Sprint.project_id == project_id)
    elif allowed_ids is not None:
        if allowed_ids:
            sprint_stmt = sprint_stmt.where(Sprint.project_id.in_(allowed_ids))
        else:
            sprint_stmt = sprint_stmt.where(Sprint.id == -1)

    sprints = list(db.scalars(sprint_stmt.order_by(Sprint.id.desc()).limit(10)).all())
    tickets_by_sprint: dict[int, list[Ticket]] = defaultdict(list)
    for t in tickets:
        if t.sprint_id is not None:
            tickets_by_sprint[t.sprint_id].append(t)

    sprint_velocity = []
    for sp in reversed(sprints):
        sp_tickets = tickets_by_sprint.get(sp.id, [])
        sprint_velocity.append(
            {
                "sprint_id": sp.id,
                "sprint_name": sp.name,
                "project_key": sp.project.key if sp.project else "",
                "status": sp.status,
                "total_tickets": len(sp_tickets),
                "completed_tickets": sum(1 for t in sp_tickets if t.status == "Done"),
                "total_effort": sum(t.estimated_effort or 0 for t in sp_tickets),
                "completed_effort": sum(
                    t.estimated_effort or 0 for t in sp_tickets if t.status == "Done"
                ),
            }
        )

    return {
        "project_id": project_id,
        "start_date": start_date,
        "end_date": end_date,
        "summary": {
            "total_tickets": total,
            "completed_tickets": completed,
            "open_tickets": open_count,
            "overdue_tickets": overdue,
            "completion_rate": completion_rate,
        },
        "by_status": [{"label": k, "count": v} for k, v in status_counts.items()],
        "by_priority": [{"label": k, "count": v} for k, v in priority_counts.items()],
        "by_type": [{"label": k, "count": v} for k, v in type_counts.items()],
        "sprint_velocity": sprint_velocity,
        "assignee_workload": sorted(
            workload_map.values(), key=lambda x: x["open_tickets"], reverse=True
        ),
        "project_progress": project_progress,
    }


def export_reports_csv(
    db: Session,
    current_user: User,
    project_id: int | None = None,
    start_date: date | None = None,
    end_date: date | None = None,
) -> str:
    tickets = _load_filtered_tickets(
        db=db,
        current_user=current_user,
        project_id=project_id,
        start_date=start_date,
        end_date=end_date,
    )

    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(
        [
            "Ticket Key",
            "Project",
            "Title",
            "Type",
            "Status",
            "Priority",
            "Assignee",
            "Estimated Effort",
            "Start Date",
            "Due Date",
            "Created At",
        ]
    )

    for t in tickets:
        project_key = t.project.key if t.project else ""
        writer.writerow(
            [
                f"{project_key}-{t.id}" if project_key else str(t.id),
                t.project.name if t.project else "",
                t.title,
                t.ticket_type,
                t.status,
                t.priority,
                t.assignee.full_name if t.assignee else "Unassigned",
                t.estimated_effort or "",
                t.start_date.isoformat() if t.start_date else "",
                t.due_date.isoformat() if t.due_date else "",
                t.created_at.isoformat() if t.created_at else "",
            ]
        )

    return buffer.getvalue()
