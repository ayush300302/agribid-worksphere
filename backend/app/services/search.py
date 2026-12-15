from fastapi import HTTPException, status
from sqlalchemy import String, cast, func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.models.project import Project
from app.models.project_member import ProjectMember
from app.models.role import Role
from app.models.team import Team
from app.models.team_member import TeamMember
from app.models.team_permission import TeamPermission
from app.models.ticket import Ticket
from app.models.user import User


def global_search(
    db: Session,
    current_user: User,
    query_text: str,
    limit: int = 8,
) -> dict:
    if not current_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is inactive",
        )

    cleaned = query_text.strip()
    if not cleaned:
        return {
            "query": "",
            "tickets": [],
            "projects": [],
            "teams": [],
            "users": [],
        }

    pattern = f"%{cleaned}%"
    role_lower = current_user.role.name.lower() if current_user.role else ""

    # 1. Accessible Projects
    proj_stmt = select(Project).where(Project.status != "Archived")
    if role_lower == "admin":
        pass
    elif role_lower == "project manager":
        proj_stmt = proj_stmt.where(Project.project_manager_id == current_user.id)
    elif role_lower in {"developer", "tester"}:
        proj_stmt = proj_stmt.join(
            ProjectMember,
            ProjectMember.project_id == Project.id,
        ).where(
            ProjectMember.user_id == current_user.id,
            ProjectMember.left_at.is_(None),
        )
    else:
        return {
            "query": cleaned,
            "tickets": [],
            "projects": [],
            "teams": [],
            "users": [],
        }

    accessible_project_ids = list(
        db.scalars(select(Project.id).where(Project.id.in_(select(proj_stmt.subquery().c.id)))).all()
    )
    # Simpler & direct accessible project IDs list:
    accessible_projects = list(db.scalars(proj_stmt).unique().all())
    accessible_project_ids = [p.id for p in accessible_projects]

    matching_projects = [
        {
            "id": p.id,
            "key": p.key,
            "name": p.name,
            "status": p.status,
        }
        for p in accessible_projects
        if cleaned.lower() in p.name.lower()
        or cleaned.lower() in p.key.lower()
        or (p.description and cleaned.lower() in p.description.lower())
    ][:limit]

    # 2. Accessible Tickets
    ticket_items: list[dict] = []
    if accessible_project_ids:
        ticket_key_expr = func.concat(Project.key, "-", cast(Ticket.id, String))
        matched_tickets = list(
            db.scalars(
                select(Ticket)
                .options(selectinload(Ticket.project))
                .join(Project, Ticket.project_id == Project.id)
                .where(
                    Ticket.project_id.in_(accessible_project_ids),
                    Ticket.is_deleted.is_(False),
                    or_(
                        Ticket.title.ilike(pattern),
                        Ticket.description.ilike(pattern),
                        ticket_key_expr.ilike(pattern),
                    ),
                )
                .order_by(Ticket.updated_at.desc())
                .limit(limit)
            ).all()
        )
        for t in matched_tickets:
            pkey = t.project.key if t.project else f"P{t.project_id}"
            ticket_items.append(
                {
                    "id": t.id,
                    "ticket_key": f"{pkey}-{t.id}",
                    "title": t.title,
                    "ticket_type": t.ticket_type,
                    "status": t.status,
                    "priority": t.priority,
                    "project_id": t.project_id,
                    "project_key": pkey,
                }
            )

    # 3. Accessible Teams
    team_stmt = select(Team).where(
        Team.is_archived.is_(False),
        or_(
            Team.name.ilike(pattern),
            Team.description.ilike(pattern),
        ),
    )
    if role_lower == "admin":
        pass
    elif role_lower == "project manager":
        permitted_team_ids = select(TeamPermission.team_id).where(
            TeamPermission.user_id == current_user.id,
            or_(
                TeamPermission.can_view.is_(True),
                TeamPermission.can_manage.is_(True),
            ),
        )
        team_stmt = team_stmt.where(
            or_(
                Team.project_manager_id == current_user.id,
                Team.id.in_(permitted_team_ids),
            )
        )
    else:
        member_team_ids = select(TeamMember.team_id).where(
            TeamMember.user_id == current_user.id,
            TeamMember.left_at.is_(None),
        )
        team_stmt = team_stmt.where(Team.id.in_(member_team_ids))

    matched_teams = [
        {
            "id": tm.id,
            "name": tm.name,
            "description": tm.description,
        }
        for tm in db.scalars(team_stmt.order_by(Team.name).limit(limit)).all()
    ]

    # 4. Accessible Users
    user_items: list[dict] = []
    if role_lower == "admin":
        user_rows = db.execute(
            select(User.id, User.full_name, User.email, Role.name)
            .join(Role, User.role_id == Role.id)
            .where(
                User.is_active.is_(True),
                or_(
                    User.full_name.ilike(pattern),
                    User.email.ilike(pattern),
                ),
            )
            .order_by(User.full_name)
            .limit(limit)
        ).all()
        user_items = [
            {
                "id": uid,
                "full_name": fname,
                "email": uemail,
                "role": rname,
            }
            for uid, fname, uemail, rname in user_rows
        ]
    elif accessible_project_ids:
        teammate_ids = set(
            db.scalars(
                select(ProjectMember.user_id).where(
                    ProjectMember.project_id.in_(accessible_project_ids),
                    ProjectMember.left_at.is_(None),
                )
            ).all()
        )
        for p in accessible_projects:
            teammate_ids.add(p.project_manager_id)
        if teammate_ids:
            user_rows = db.execute(
                select(User.id, User.full_name, User.email, Role.name)
                .join(Role, User.role_id == Role.id)
                .where(
                    User.id.in_(teammate_ids),
                    User.is_active.is_(True),
                    or_(
                        User.full_name.ilike(pattern),
                        User.email.ilike(pattern),
                    ),
                )
                .order_by(User.full_name)
                .limit(limit)
            ).all()
            user_items = [
                {
                    "id": uid,
                    "full_name": fname,
                    "email": uemail,
                    "role": rname,
                }
                for uid, fname, uemail, rname in user_rows
            ]

    return {
        "query": cleaned,
        "tickets": ticket_items,
        "projects": matching_projects,
        "teams": matched_teams,
        "users": user_items,
    }
