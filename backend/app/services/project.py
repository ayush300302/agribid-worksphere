
from datetime import date, datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import select, func
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session, selectinload

from app.models.project import Project
from app.models.project_member import ProjectMember
from app.models.project_attachment import ProjectAttachment
from app.models.ticket import Ticket
from app.models.ticket_activity import TicketActivity
from app.models.team import Team
from app.models.team_member import TeamMember
from app.models.user import User
from app.models.role import Role
from app.schemas.project import ProjectCreate
from app.services.notification import create_notifications_for_users


PROJECT_STATUSES = {
    "Planning",
    "Active",
    "On Hold",
    "Completed",
    "Archived",
}


# ---------------------------------------------------------
# PROJECT AUTHORIZATION
# ---------------------------------------------------------

def get_project_or_404(
    db: Session,
    project_id: int,
) -> Project:

    project = db.scalar(
        select(Project)
        .options(
            selectinload(Project.manager),
            selectinload(Project.team),
        )
        .where(Project.id == project_id)
    )

    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found",
        )

    return project


def authorize_project_access(
    db: Session,
    project: Project,
    current_user: User,
    require_manage: bool = False,
) -> Project:

    if not current_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is inactive",
        )

    role_name = current_user.role.name

    # Admin has complete access.
    if role_name == "Admin":
        return project

    # Project Managers can access only their own projects.
    if role_name == "Project Manager":

        if project.project_manager_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have access to this project",
            )

        return project

    # Developers and Testers can only view projects
    # where they have an active project membership.
    if role_name in {"Developer", "Tester"}:

        if require_manage:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You have read-only access to this project",
            )

        membership = db.scalar(
            select(ProjectMember).where(
                ProjectMember.project_id == project.id,
                ProjectMember.user_id == current_user.id,
                ProjectMember.left_at.is_(None),
            )
        )

        if not membership:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are not an active member of this project",
            )

        return project

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="You do not have permission to access projects",
    )


# ---------------------------------------------------------
# VALIDATION HELPERS
# ---------------------------------------------------------

def validate_project_manager(
    db: Session,
    user_id: int,
) -> User:

    user = db.get(User, user_id)

    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project manager not found",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot assign an inactive user as project manager",
        )

    role = db.get(Role, user.role_id)

    if not role or role.name != "Project Manager":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Selected user must have the Project Manager role",
        )

    return user


def validate_project_team(
    db: Session,
    team_id: int,
) -> Team:

    team = db.get(Team, team_id)

    if not team:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Team not found",
        )

    if team.is_archived:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot assign an archived team to a project",
        )

    return team


def validate_team_project_manager(
    db: Session,
    team_id: int,
    manager_id: int,
) -> Team:

    team = validate_project_team(db, team_id)

    if team.project_manager_id is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "This team does not have a designated Project Manager. "
                "Please assign one before creating a project."
            ),
        )

    if team.project_manager_id != manager_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "The Project Manager must match the designated "
                "Project Manager of the selected team."
            ),
        )

    validate_project_manager(
        db=db,
        user_id=team.project_manager_id,
    )

    return team


# ---------------------------------------------------------
# CREATE PROJECT
# ---------------------------------------------------------

def create_project(
    db: Session,
    project_data: ProjectCreate,
    current_user: User,
) -> Project:

    if not current_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is inactive",
        )

    role_name = current_user.role.name

    if role_name not in {"Admin", "Project Manager"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only Admins and Project Managers can create projects",
        )

    project_key = project_data.key.strip().upper()

    if not project_key:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Project key cannot be empty",
        )

    existing_project = db.scalar(
        select(Project).where(Project.key == project_key)
    )

    if existing_project:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A project with this key already exists",
        )

    # A Project Manager can only create projects
    # assigned to themselves.
    if role_name == "Project Manager":

        if project_data.project_manager_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only create projects assigned to yourself",
            )

        manager_id = current_user.id

    else:
        manager_id = project_data.project_manager_id

    # The selected Project Manager must match
    # the designated Project Manager of the selected Team.
    validate_team_project_manager(
        db=db,
        team_id=project_data.team_id,
        manager_id=manager_id,
    )

    if project_data.start_date and project_data.end_date:

        if project_data.end_date < project_data.start_date:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="End date cannot be earlier than start date",
            )

    new_project = Project(
        name=project_data.name.strip(),
        key=project_key,
        description=(
            project_data.description.strip()
            if project_data.description
            else None
        ),
        icon=project_data.icon,
        project_manager_id=manager_id,
        team_id=project_data.team_id,
        start_date=project_data.start_date,
        end_date=project_data.end_date,
        status=project_data.status,
        visibility=project_data.visibility,
    )

    try:
        db.add(new_project)
        db.commit()

        return get_project_or_404(db, new_project.id)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Project key already exists",
        )

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to create project due to a database error",
        )


# ---------------------------------------------------------
# GET ALL ACCESSIBLE ACTIVE PROJECTS
# ---------------------------------------------------------

def get_all_projects(
    db: Session,
    current_user: User,
) -> list[Project]:

    if not current_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is inactive",
        )

    role_name = current_user.role.name

    statement = (
        select(Project)
        .options(
            selectinload(Project.manager),
            selectinload(Project.team),
        )
        .where(Project.status != "Archived")
    )

    if role_name == "Admin":
        pass

    elif role_name == "Project Manager":
        statement = statement.where(
            Project.project_manager_id == current_user.id
        )

    elif role_name in {"Developer", "Tester"}:
        dev_statement = (
            select(Project, ProjectMember.can_create_tickets)
            .options(
                selectinload(Project.manager),
                selectinload(Project.team),
            )
            .join(
                ProjectMember,
                ProjectMember.project_id == Project.id,
            )
            .where(
                Project.status != "Archived",
                ProjectMember.user_id == current_user.id,
                ProjectMember.left_at.is_(None),
            )
            .order_by(Project.created_at.desc())
        )
        rows = db.execute(dev_statement).unique().all()
        projects = []
        for project, can_create in rows:
            project._can_create_tickets = bool(can_create)
            projects.append(project)
        return projects

    else:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to view projects",
        )

    projects = db.scalars(
        statement.order_by(Project.created_at.desc())
    ).unique().all()

    return list(projects)


# ---------------------------------------------------------
# GET PROJECT BY ID
# ---------------------------------------------------------

def get_project_by_id(
    db: Session,
    project_id: int,
    current_user: User,
) -> Project:

    project = get_project_or_404(db, project_id)

    authorize_project_access(
        db,
        project,
        current_user,
    )

    if current_user.role.name in {"Developer", "Tester"}:
        membership = db.scalar(
            select(ProjectMember).where(
                ProjectMember.project_id == project.id,
                ProjectMember.user_id == current_user.id,
                ProjectMember.left_at.is_(None),
            )
        )
        project._can_create_tickets = bool(
            membership and membership.can_create_tickets
        )
    else:
        project._can_create_tickets = True

    return project


# ---------------------------------------------------------
# UPDATE PROJECT
# ---------------------------------------------------------

def update_project(
    db: Session,
    project_id: int,
    update_data: dict,
    current_user: User,
) -> Project:

    project = get_project_or_404(db, project_id)

    authorize_project_access(
        db,
        project,
        current_user,
        require_manage=True,
    )

    if project.status == "Archived":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Restore the project before editing its details",
        )

    if not update_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No update fields provided",
        )

    # Only Admins can transfer project ownership.
    if (
        "project_manager_id" in update_data
        and current_user.role.name != "Admin"
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only Admins can change project ownership",
        )

    # Validate the resulting Team and Project Manager
    # whenever either association is changed.
    if (
        "team_id" in update_data
        or "project_manager_id" in update_data
    ):

        target_team_id = update_data.get(
            "team_id",
            project.team_id,
        )

        target_manager_id = update_data.get(
            "project_manager_id",
            project.project_manager_id,
        )

        if target_team_id is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Project team cannot be null",
            )

        if target_manager_id is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Project manager cannot be null",
            )

        validate_team_project_manager(
            db=db,
            team_id=target_team_id,
            manager_id=target_manager_id,
        )

    if "name" in update_data:

        name = update_data["name"]

        if name is None or not name.strip():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Project name cannot be empty",
            )

        project.name = name.strip()

    if "key" in update_data:

        key = update_data["key"]

        if key is None or not key.strip():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Project key cannot be empty",
            )

        key = key.strip().upper()

        existing_project = db.scalar(
            select(Project).where(
                Project.key == key,
                Project.id != project_id,
            )
        )

        if existing_project:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A project with this key already exists",
            )

        project.key = key

    if "description" in update_data:

        description = update_data["description"]

        project.description = (
            description.strip() if description else None
        )

    if "icon" in update_data:
        project.icon = update_data["icon"]

    if "project_manager_id" in update_data:

        manager_id = update_data["project_manager_id"]

        if manager_id is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Project manager cannot be null",
            )

        validate_project_manager(db, manager_id)

        project.project_manager_id = manager_id

    if "team_id" in update_data:

        team_id = update_data["team_id"]

        if team_id is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Project team cannot be null",
            )

        validate_project_team(db, team_id)

        project.team_id = team_id

    if "start_date" in update_data:
        project.start_date = update_data["start_date"]

    if "end_date" in update_data:
        project.end_date = update_data["end_date"]

    if (
        project.start_date
        and project.end_date
        and project.end_date < project.start_date
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="End date cannot be earlier than start date",
        )

    if "status" in update_data:

        new_status = update_data["status"]

        if new_status not in PROJECT_STATUSES - {"Archived"}:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid project status",
            )

        project.status = new_status

    if "visibility" in update_data:
        project.visibility = update_data["visibility"]

    try:
        db.commit()

        return get_project_or_404(db, project.id)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Project update conflicts with existing data",
        )

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to update project",
        )


# ---------------------------------------------------------
# ARCHIVE PROJECT
# ---------------------------------------------------------

def archive_project(
    db: Session,
    project_id: int,
    current_user: User,
) -> Project:

    project = get_project_or_404(db, project_id)

    authorize_project_access(
        db,
        project,
        current_user,
        require_manage=True,
    )

    if project.status == "Archived":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Project is already archived",
        )

    try:
        project.status = "Archived"

        db.commit()

        return get_project_or_404(db, project.id)

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to archive project",
        )


# ---------------------------------------------------------
# RESTORE PROJECT
# ---------------------------------------------------------

def restore_project(
    db: Session,
    project_id: int,
    current_user: User,
) -> Project:

    project = get_project_or_404(db, project_id)

    authorize_project_access(
        db,
        project,
        current_user,
        require_manage=True,
    )

    if project.status != "Archived":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Project is not archived",
        )

    validate_project_team(db, project.team_id)

    try:
        project.status = "Planning"

        db.commit()

        return get_project_or_404(db, project.id)

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to restore project",
        )


# ---------------------------------------------------------
# ADD PROJECT MEMBER
# ---------------------------------------------------------

def add_project_member(
    db: Session,
    project_id: int,
    user_id: int,
    current_user: User,
    can_create_tickets: bool = False,
) -> ProjectMember:

    project = get_project_or_404(db, project_id)

    authorize_project_access(
        db,
        project,
        current_user,
        require_manage=True,
    )

    if project.status == "Archived":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot add members to an archived project",
        )

    user = db.get(User, user_id)

    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot add an inactive user to a project",
        )

    # The user must be an active member of the assigned team.
    team_membership = db.scalar(
        select(TeamMember).where(
            TeamMember.team_id == project.team_id,
            TeamMember.user_id == user_id,
            TeamMember.left_at.is_(None),
        )
    )

    if not team_membership:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User must be an active member of the assigned team",
        )

    membership = db.scalar(
        select(ProjectMember).where(
            ProjectMember.project_id == project_id,
            ProjectMember.user_id == user_id,
        )
    )

    if membership:

        if membership.left_at is None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="User is already a member of this project",
            )

        membership.left_at = None
        membership.joined_at = datetime.now(timezone.utc)
        membership.can_create_tickets = can_create_tickets

    else:

        membership = ProjectMember(
            project_id=project_id,
            user_id=user_id,
            can_create_tickets=can_create_tickets,
        )

        db.add(membership)

    try:
        create_notifications_for_users(
            db=db,
            recipient_ids=[user_id],
            notification_type="PROJECT_MEMBER_ADDED",
            title=f"Added to {project.key}",
            message=f"{current_user.full_name} added you to project {project.name} ({project.key}).",
            actor_id=current_user.id,
            project_id=project.id,
        )
        db.commit()
        db.refresh(membership)

        return membership

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Project membership already exists",
        )

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to add project member",
        )


# ---------------------------------------------------------
# GET ACTIVE PROJECT MEMBERS
# ---------------------------------------------------------

def get_project_members(
    db: Session,
    project_id: int,
    current_user: User,
) -> list[dict]:

    project = get_project_or_404(db, project_id)

    authorize_project_access(
        db,
        project,
        current_user,
    )

    statement = (
        select(
            ProjectMember,
            User.full_name,
            User.email,
            Role.name,
        )
        .join(User, ProjectMember.user_id == User.id)
        .join(Role, User.role_id == Role.id)
        .where(
            ProjectMember.project_id == project_id,
            ProjectMember.left_at.is_(None),
        )
        .order_by(ProjectMember.joined_at.desc())
    )

    results = db.execute(statement).all()

    members = []

    for membership, user_name, email, role_name in results:

        members.append({
            "id": membership.id,
            "project_id": membership.project_id,
            "user_id": membership.user_id,
            "user_name": user_name,
            "email": email,
            "role": role_name,
            "can_create_tickets": membership.can_create_tickets,
            "joined_at": membership.joined_at,
            "left_at": membership.left_at,
        })

    return members


# ---------------------------------------------------------
# REMOVE PROJECT MEMBER
# ---------------------------------------------------------

def remove_project_member(
    db: Session,
    project_id: int,
    user_id: int,
    current_user: User,
) -> ProjectMember:

    project = get_project_or_404(db, project_id)

    authorize_project_access(
        db,
        project,
        current_user,
        require_manage=True,
    )

    membership = db.scalar(
        select(ProjectMember).where(
            ProjectMember.project_id == project_id,
            ProjectMember.user_id == user_id,
            ProjectMember.left_at.is_(None),
        )
    )

    if not membership:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Active project membership not found",
        )

    try:
        membership.left_at = datetime.now(timezone.utc)

        db.commit()
        db.refresh(membership)

        return membership

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to remove project member",
        )


# ---------------------------------------------------------
# UPDATE PROJECT MEMBER TICKET CREATION PERMISSION
# ---------------------------------------------------------

def update_project_member_permission(
    db: Session,
    project_id: int,
    user_id: int,
    can_create_tickets: bool,
    current_user: User,
) -> dict:

    project = get_project_or_404(db, project_id)

    authorize_project_access(
        db,
        project,
        current_user,
        require_manage=True,
    )

    if project.status == "Archived":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot update member permissions on an archived project",
        )

    row = db.execute(
        select(
            ProjectMember,
            User.full_name,
            User.email,
            Role.name,
        )
        .join(User, ProjectMember.user_id == User.id)
        .join(Role, User.role_id == Role.id)
        .where(
            ProjectMember.project_id == project_id,
            ProjectMember.user_id == user_id,
            ProjectMember.left_at.is_(None),
        )
    ).first()

    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Active project membership not found",
        )

    membership, user_name, email, role_name = row

    try:
        membership.can_create_tickets = can_create_tickets
        db.commit()
        db.refresh(membership)

        return {
            "id": membership.id,
            "project_id": membership.project_id,
            "user_id": membership.user_id,
            "user_name": user_name,
            "email": email,
            "role": role_name,
            "can_create_tickets": membership.can_create_tickets,
            "joined_at": membership.joined_at,
            "left_at": membership.left_at,
        }

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to update project member permission",
        )


# ---------------------------------------------------------
# PROJECT OVERVIEW & STATISTICS SUMMARY
# ---------------------------------------------------------

def get_project_overview(
    db: Session,
    project_id: int,
    current_user: User,
) -> dict:
    """Return project details with aggregated ticket, member, and activity statistics."""
    project = get_project_or_404(db, project_id)

    authorize_project_access(
        db=db,
        project=project,
        current_user=current_user,
    )

    member_count = db.scalar(
        select(func.count(ProjectMember.id)).where(
            ProjectMember.project_id == project_id,
            ProjectMember.left_at.is_(None),
        )
    ) or 0

    attachment_count = db.scalar(
        select(func.count(ProjectAttachment.id)).where(
            ProjectAttachment.project_id == project_id,
            ProjectAttachment.is_deleted.is_(False),
        )
    ) or 0

    tickets = db.execute(
        select(
            Ticket.id,
            Ticket.status,
            Ticket.priority,
            Ticket.ticket_type,
            Ticket.due_date,
        ).where(
            Ticket.project_id == project_id,
            Ticket.is_deleted.is_(False),
        )
    ).all()

    today = date.today()
    total_tickets = len(tickets)
    completed_tickets = 0
    pending_tickets = 0
    overdue_tickets = 0
    tickets_by_status: dict[str, int] = {}
    tickets_by_priority: dict[str, int] = {}
    tickets_by_type: dict[str, int] = {}

    for _, ticket_status, priority, ticket_type, due_date in tickets:
        tickets_by_status[ticket_status] = tickets_by_status.get(ticket_status, 0) + 1
        tickets_by_priority[priority] = tickets_by_priority.get(priority, 0) + 1
        tickets_by_type[ticket_type] = tickets_by_type.get(ticket_type, 0) + 1

        if ticket_status == "Done":
            completed_tickets += 1
        elif ticket_status != "Cancelled":
            pending_tickets += 1
            if due_date is not None and due_date < today:
                overdue_tickets += 1

    active_scope_total = completed_tickets + pending_tickets
    completion_percentage = (
        round((completed_tickets / active_scope_total) * 100.0, 2)
        if active_scope_total > 0
        else 0.0
    )

    recent_activity_rows = db.execute(
        select(
            TicketActivity,
            Ticket.id.label("t_id"),
            User.full_name.label("user_name"),
        )
        .join(Ticket, TicketActivity.ticket_id == Ticket.id)
        .outerjoin(User, TicketActivity.user_id == User.id)
        .where(
            Ticket.project_id == project_id,
            Ticket.is_deleted.is_(False),
        )
        .order_by(
            TicketActivity.created_at.desc(),
            TicketActivity.id.desc(),
        )
        .limit(15)
    ).all()

    recent_activities = [
        {
            "id": activity.id,
            "ticket_id": t_id,
            "ticket_key": f"{project.key}-{t_id}",
            "user_id": activity.user_id,
            "user_name": user_name,
            "activity_type": activity.activity_type,
            "description": activity.description,
            "created_at": activity.created_at,
        }
        for activity, t_id, user_name in recent_activity_rows
    ]

    return {
        "project": project,
        "member_count": member_count,
        "attachment_count": attachment_count,
        "total_tickets": total_tickets,
        "completed_tickets": completed_tickets,
        "pending_tickets": pending_tickets,
        "overdue_tickets": overdue_tickets,
        "completion_percentage": completion_percentage,
        "tickets_by_status": tickets_by_status,
        "tickets_by_priority": tickets_by_priority,
        "tickets_by_type": tickets_by_type,
        "recent_activities": recent_activities,
    }
