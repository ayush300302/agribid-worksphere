from datetime import date, timedelta

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.models.project import Project
from app.models.project_member import ProjectMember
from app.models.role import Role
from app.models.team import Team
from app.models.ticket import Ticket
from app.models.ticket_activity import TicketActivity
from app.models.user import User


def _accessible_projects(db: Session, current_user: User) -> list[Project]:
    role_name = current_user.role.name.lower() if current_user.role else ""
    stmt = select(Project).where(Project.status != "Archived")

    if role_name == "admin":
        pass
    elif role_name == "project manager":
        stmt = stmt.where(Project.project_manager_id == current_user.id)
    elif role_name in {"developer", "tester"}:
        stmt = stmt.join(
            ProjectMember,
            ProjectMember.project_id == Project.id,
        ).where(
            ProjectMember.user_id == current_user.id,
            ProjectMember.left_at.is_(None),
        )
    else:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to view dashboards",
        )

    return list(
        db.scalars(stmt.order_by(Project.created_at.desc())).unique().all()
    )


def _serialize_ticket_item(ticket: Ticket) -> dict:
    key_prefix = ticket.project.key if ticket.project else f"P{ticket.project_id}"
    return {
        "id": ticket.id,
        "ticket_key": f"{key_prefix}-{ticket.id}",
        "title": ticket.title,
        "ticket_type": ticket.ticket_type,
        "status": ticket.status,
        "priority": ticket.priority,
        "due_date": ticket.due_date,
        "project_id": ticket.project_id,
        "project_key": key_prefix,
        "assignee_name": ticket.assignee.full_name if ticket.assignee else None,
        "tester_name": ticket.tester.full_name if ticket.tester else None,
    }


def get_dashboard_summary(db: Session, current_user: User) -> dict:
    if not current_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is inactive",
        )

    role_label = current_user.role.name if current_user.role else "Unknown"
    role_lower = role_label.lower()
    today = date.today()
    deadline_cutoff = today + timedelta(days=7)

    projects = _accessible_projects(db, current_user)
    project_ids = [p.id for p in projects]

    tickets: list[Ticket] = []
    if project_ids:
        tickets = list(
            db.scalars(
                select(Ticket)
                .options(
                    selectinload(Ticket.project),
                    selectinload(Ticket.assignee),
                    selectinload(Ticket.tester),
                )
                .where(
                    Ticket.project_id.in_(project_ids),
                    Ticket.is_deleted.is_(False),
                )
                .order_by(Ticket.updated_at.desc(), Ticket.id.desc())
            ).all()
        )

    # Project summaries
    project_stats: dict[int, dict[str, int]] = {
        pid: {"total": 0, "completed": 0, "overdue": 0}
        for pid in project_ids
    }
    for t in tickets:
        st = project_stats[t.project_id]
        st["total"] += 1
        if t.status == "Done":
            st["completed"] += 1
        elif (
            t.due_date is not None
            and t.due_date < today
            and t.status != "Cancelled"
        ):
            st["overdue"] += 1

    project_summaries = []
    for p in projects:
        st = project_stats[p.id]
        total = st["total"]
        comp = st["completed"]
        pct = round((comp / total) * 100.0, 1) if total > 0 else 0.0
        project_summaries.append(
            {
                "id": p.id,
                "key": p.key,
                "name": p.name,
                "status": p.status,
                "total_tickets": total,
                "completed_tickets": comp,
                "overdue_tickets": st["overdue"],
                "completion_percentage": pct,
            }
        )

    # Recent activities scoped to accessible projects
    recent_activities: list[dict] = []
    if project_ids:
        act_rows = list(
            db.scalars(
                select(TicketActivity)
                .join(Ticket, TicketActivity.ticket_id == Ticket.id)
                .options(
                    selectinload(TicketActivity.user),
                    selectinload(TicketActivity.ticket).selectinload(
                        Ticket.project
                    ),
                )
                .where(
                    Ticket.project_id.in_(project_ids),
                    Ticket.is_deleted.is_(False),
                )
                .order_by(TicketActivity.created_at.desc())
                .limit(12)
            ).all()
        )
        for act in act_rows:
            t_key = (
                f"{act.ticket.project.key}-{act.ticket_id}"
                if act.ticket and act.ticket.project
                else f"#{act.ticket_id}"
            )
            recent_activities.append(
                {
                    "id": act.id,
                    "ticket_id": act.ticket_id,
                    "ticket_key": t_key,
                    "user_name": act.user.full_name if act.user else "System",
                    "activity_type": act.activity_type,
                    "description": act.description,
                    "created_at": act.created_at,
                }
            )

    def _is_overdue(t: Ticket) -> bool:
        return bool(
            t.due_date
            and t.due_date < today
            and t.status not in {"Done", "Cancelled"}
        )

    def _is_upcoming(t: Ticket) -> bool:
        return bool(
            t.due_date
            and today <= t.due_date <= deadline_cutoff
            and t.status not in {"Done", "Cancelled"}
        )

    team_distribution: list[dict] = []
    team_workload: list[dict] = []
    upcoming_tickets: list[Ticket] = []
    work_queue_tickets: list[Ticket] = []
    metrics: dict[str, int | float] = {}

    if role_lower == "admin":
        total_users = db.scalar(select(func.count(User.id))) or 0
        active_users = (
            db.scalar(
                select(func.count(User.id)).where(User.is_active.is_(True))
            )
            or 0
        )
        total_teams = (
            db.scalar(
                select(func.count(Team.id)).where(Team.is_archived.is_(False))
            )
            or 0
        )
        total_projects_all = db.scalar(select(func.count(Project.id))) or 0
        active_projects_cnt = sum(1 for p in projects if p.status == "Active")
        completed_projects_cnt = sum(
            1 for p in projects if p.status == "Completed"
        )
        completed_t = sum(1 for t in tickets if t.status == "Done")
        pending_t = sum(
            1 for t in tickets if t.status not in {"Done", "Cancelled"}
        )
        overdue_t = sum(1 for t in tickets if _is_overdue(t))

        metrics = {
            "total_users": total_users,
            "active_users": active_users,
            "total_teams": total_teams,
            "total_projects": total_projects_all,
            "active_projects": active_projects_cnt,
            "completed_projects": completed_projects_cnt,
            "total_tickets": len(tickets),
            "pending_tickets": pending_t,
            "completed_tickets": completed_t,
            "overdue_tickets": overdue_t,
        }
        upcoming_tickets = [t for t in tickets if _is_upcoming(t) or _is_overdue(t)]
        work_queue_tickets = [
            t
            for t in tickets
            if t.status not in {"Done", "Cancelled"}
        ]

        # Team-wise project distribution
        active_teams = list(
            db.scalars(
                select(Team).where(Team.is_archived.is_(False)).order_by(Team.name)
            ).all()
        )
        proj_by_team: dict[int, set[int]] = {tm.id: set() for tm in active_teams}
        for p in projects:
            if p.team_id in proj_by_team:
                proj_by_team[p.team_id].add(p.id)
        for tm in active_teams:
            pids = proj_by_team[tm.id]
            active_ticket_cnt = sum(
                1
                for t in tickets
                if t.project_id in pids and t.status not in {"Done", "Cancelled"}
            )
            team_distribution.append(
                {
                    "team_id": tm.id,
                    "team_name": tm.name,
                    "project_count": len(pids),
                    "active_ticket_count": active_ticket_cnt,
                }
            )

    elif role_lower == "project manager":
        total_t = len(tickets)
        completed_t = sum(1 for t in tickets if t.status == "Done")
        in_progress_t = sum(1 for t in tickets if t.status == "In Progress")
        open_t = sum(
            1 for t in tickets if t.status not in {"Done", "Cancelled"}
        )
        overdue_t = sum(1 for t in tickets if _is_overdue(t))
        pct = round((completed_t / total_t) * 100.0, 1) if total_t > 0 else 0.0

        metrics = {
            "assigned_projects": len(projects),
            "completion_percentage": pct,
            "total_tickets": total_t,
            "open_tickets": open_t,
            "in_progress_tickets": in_progress_t,
            "completed_tickets": completed_t,
            "overdue_tickets": overdue_t,
        }
        upcoming_tickets = [t for t in tickets if _is_upcoming(t) or _is_overdue(t)]
        work_queue_tickets = [
            t
            for t in tickets
            if t.status in {"In Review", "Blocked", "Reopened"} or _is_overdue(t)
        ]

    elif role_lower == "developer":
        my_tickets = [t for t in tickets if t.assignee_id == current_user.id]
        pending_t = [
            t for t in my_tickets if t.status not in {"Done", "Cancelled"}
        ]
        in_prog = [t for t in my_tickets if t.status == "In Progress"]
        in_review = [t for t in my_tickets if t.status == "In Review"]
        completed_t = [t for t in my_tickets if t.status == "Done"]
        overdue_t = [t for t in my_tickets if _is_overdue(t)]
        upcoming_tickets = [
            t for t in my_tickets if _is_upcoming(t) or _is_overdue(t)
        ]
        work_queue_tickets = pending_t

        metrics = {
            "my_assigned_tickets": len(my_tickets),
            "my_pending_tickets": len(pending_t),
            "in_progress_tickets": len(in_prog),
            "tickets_awaiting_review": len(in_review),
            "completed_tickets": len(completed_t),
            "overdue_tasks": len(overdue_t),
            "upcoming_deadlines_count": len(upcoming_tickets),
        }

    else:  # Tester / QA
        assigned_qa = [t for t in tickets if t.tester_id == current_user.id]
        testing_queue = [
            t
            for t in tickets
            if t.status == "Testing"
            and (t.tester_id == current_user.id or t.tester_id is None)
        ]
        passed_t = [t for t in assigned_qa if t.status == "Done"]
        reopened_t = [t for t in assigned_qa if t.status == "Reopened"]
        bugs_reported = [
            t
            for t in tickets
            if t.reporter_id == current_user.id and t.ticket_type == "Bug"
        ]
        pending_qa = [
            t for t in assigned_qa if t.status not in {"Done", "Cancelled"}
        ]
        upcoming_tickets = [
            t for t in assigned_qa if _is_upcoming(t) or _is_overdue(t)
        ]
        work_queue_tickets = testing_queue or pending_qa

        metrics = {
            "assigned_testing_tickets": len(assigned_qa),
            "testing_queue": len(testing_queue),
            "passed_tickets": len(passed_t),
            "reopened_tickets": len(reopened_t),
            "bugs_reported": len(bugs_reported),
            "pending_testing": len(pending_qa),
            "upcoming_deadlines_count": len(upcoming_tickets),
        }

    # Workload breakdown for Admin and PM
    if role_lower in {"admin", "project manager"} and project_ids:
        member_rows = db.execute(
            select(User.id, User.full_name, Role.name)
            .join(Role, User.role_id == Role.id)
            .join(ProjectMember, ProjectMember.user_id == User.id)
            .where(
                ProjectMember.project_id.in_(project_ids),
                ProjectMember.left_at.is_(None),
                User.is_active.is_(True),
            )
        ).unique().all()

        workload_map: dict[int, dict] = {}
        for uid, uname, rname in member_rows:
            workload_map[uid] = {
                "user_id": uid,
                "user_name": uname,
                "role": rname,
                "assigned_count": 0,
                "in_progress_count": 0,
                "completed_count": 0,
            }
        for t in tickets:
            for person_id in (t.assignee_id, t.tester_id):
                if person_id and person_id in workload_map:
                    workload_map[person_id]["assigned_count"] += 1
                    if t.status in {"In Progress", "Testing", "In Review"}:
                        workload_map[person_id]["in_progress_count"] += 1
                    elif t.status == "Done":
                        workload_map[person_id]["completed_count"] += 1
        team_workload = sorted(
            workload_map.values(),
            key=lambda w: (-w["assigned_count"], w["user_name"]),
        )[:10]

    upcoming_sorted = sorted(
        upcoming_tickets,
        key=lambda t: (t.due_date or today, t.id),
    )[:10]

    return {
        "role": role_label,
        "metrics": metrics,
        "projects": project_summaries[:10],
        "work_queue": [_serialize_ticket_item(t) for t in work_queue_tickets[:10]],
        "upcoming_deadlines": [
            _serialize_ticket_item(t) for t in upcoming_sorted
        ],
        "recent_activities": recent_activities,
        "team_distribution": team_distribution,
        "team_workload": team_workload,
    }
