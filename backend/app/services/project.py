
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from app.models.project import Project
from app.models.project_member import ProjectMember
from app.models.team import Team
from app.models.team_member import TeamMember
from app.models.user import User
from app.models.role import Role
from app.schemas.project import ProjectCreate


# Allowed project statuses
PROJECT_STATUSES = {
    "Planning",
    "Active",
    "On Hold",
    "Completed",
    "Archived",
}


# Validate project manager
def validate_project_manager(db: Session, user_id: int) -> User:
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


# Validate assigned team
def validate_project_team(db: Session, team_id: int) -> Team:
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


# Create a new project
def create_project(
    db: Session,
    project_data: ProjectCreate,
) -> Project:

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

    validate_project_manager(
        db,
        project_data.project_manager_id,
    )

    validate_project_team(
        db,
        project_data.team_id,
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
        project_manager_id=project_data.project_manager_id,
        team_id=project_data.team_id,
        start_date=project_data.start_date,
        end_date=project_data.end_date,
        status=project_data.status,
        visibility=project_data.visibility,
    )

    try:
        db.add(new_project)
        db.commit()
        db.refresh(new_project)

        return new_project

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


# Retrieve all active projects
def get_all_projects(db: Session) -> list[Project]:

    projects = db.scalars(
        select(Project)
        .where(Project.status != "Archived")
        .order_by(Project.created_at.desc())
    ).all()

    return list(projects)


# Retrieve a project by ID
def get_project_by_id(
    db: Session,
    project_id: int,
) -> Project:

    project = db.get(Project, project_id)

    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found",
        )

    return project


# Update project details
def update_project(
    db: Session,
    project_id: int,
    update_data: dict,
) -> Project:

    project = db.get(Project, project_id)

    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found",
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

    # Validate project name
    if "name" in update_data:
        name = update_data["name"]

        if name is None or not name.strip():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Project name cannot be empty",
            )

        project.name = name.strip()

    # Validate and update project key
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

    # Update description
    if "description" in update_data:
        description = update_data["description"]

        project.description = (
            description.strip() if description else None
        )

    # Update icon
    if "icon" in update_data:
        project.icon = update_data["icon"]

    # Validate project manager
    if "project_manager_id" in update_data:
        manager_id = update_data["project_manager_id"]

        if manager_id is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Project manager cannot be null",
            )

        validate_project_manager(db, manager_id)
        project.project_manager_id = manager_id

    # Validate assigned team
    if "team_id" in update_data:
        team_id = update_data["team_id"]

        if team_id is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Project team cannot be null",
            )

        validate_project_team(db, team_id)
        project.team_id = team_id

    # Update dates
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

    # Update status
    if "status" in update_data:
        new_status = update_data["status"]

        if new_status not in PROJECT_STATUSES - {"Archived"}:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid project status",
            )

        project.status = new_status

    # Update visibility
    if "visibility" in update_data:
        project.visibility = update_data["visibility"]

    try:
        db.commit()
        db.refresh(project)

        return project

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


# Archive a project
def archive_project(
    db: Session,
    project_id: int,
) -> Project:

    project = db.get(Project, project_id)

    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found",
        )

    if project.status == "Archived":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Project is already archived",
        )

    try:
        project.status = "Archived"

        db.commit()
        db.refresh(project)

        return project

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to archive project",
        )


# Restore an archived project
def restore_project(
    db: Session,
    project_id: int,
) -> Project:

    project = db.get(Project, project_id)

    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found",
        )

    if project.status != "Archived":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Project is not archived",
        )

    # Ensure the assigned team is still active
    validate_project_team(db, project.team_id)

    try:
        project.status = "Planning"

        db.commit()
        db.refresh(project)

        return project

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to restore project",
        )


# Add a member to a project
def add_project_member(
    db: Session,
    project_id: int,
    user_id: int,
) -> ProjectMember:

    project = db.get(Project, project_id)

    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found",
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

    # User must belong to the project's assigned team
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

        # Reactivate previous membership
        membership.left_at = None
        membership.joined_at = datetime.now(timezone.utc)

    else:
        membership = ProjectMember(
            project_id=project_id,
            user_id=user_id,
        )
        db.add(membership)

    try:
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


# Retrieve active project members
def get_project_members(
    db: Session,
    project_id: int,
) -> list[dict]:

    project = db.get(Project, project_id)

    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found",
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
            "joined_at": membership.joined_at,
            "left_at": membership.left_at,
        })

    return members


# Remove a member from a project (soft removal)
def remove_project_member(
    db: Session,
    project_id: int,
    user_id: int,
) -> ProjectMember:

    project = db.get(Project, project_id)

    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found",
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
