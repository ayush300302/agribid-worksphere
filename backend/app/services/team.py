
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session, selectinload

from app.models.team import Team
from app.models.team_member import TeamMember
from app.models.team_permission import TeamPermission
from app.models.user import User
from app.models.role import Role
from app.schemas.team import TeamCreate

from app.services.team_authorization import (
    authorize_team_access,
    get_accessible_teams,
)


# --------------------------------------------------
# VALIDATE DESIGNATED PROJECT MANAGER
# --------------------------------------------------

def validate_project_manager(
    db: Session,
    user_id: int,
) -> User:

    user = db.get(User, user_id)

    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project Manager not found",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot assign an inactive Project Manager",
        )

    if not user.role or user.role.name != "Project Manager":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Selected user must have the Project Manager role",
        )

    return user


def sync_designated_pm_permission(
    db: Session,
    team_id: int,
    project_manager_id: int | None,
) -> None:
    """Ensure the team's designated PM holds 'manage' TeamPermission."""
    if project_manager_id is None:
        return

    existing_permission = db.scalar(
        select(TeamPermission).where(
            TeamPermission.team_id == team_id,
            TeamPermission.user_id == project_manager_id,
        )
    )

    if existing_permission is None:
        db.add(
            TeamPermission(
                team_id=team_id,
                user_id=project_manager_id,
                permission="manage",
            )
        )
    elif existing_permission.permission != "manage":
        existing_permission.permission = "manage"


def get_team_with_relations(db: Session, team_id: int) -> Team:
    team = db.scalar(
        select(Team)
        .options(
            selectinload(Team.project_manager),
            selectinload(Team.team_lead),
        )
        .where(Team.id == team_id)
    )
    return team


# --------------------------------------------------
# CREATE TEAM (ADMIN ONLY THROUGH API)
# --------------------------------------------------

def create_team(
    db: Session,
    team_data: TeamCreate,
) -> Team:

    team_name = team_data.name.strip()

    existing_team = db.scalar(
        select(Team).where(Team.name == team_name)
    )

    if existing_team:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A team with this name already exists",
        )

    if team_data.project_manager_id is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A designated Project Manager is required when creating a team",
        )

    validate_project_manager(
        db=db,
        user_id=team_data.project_manager_id,
    )

    new_team = Team(
        name=team_name,
        description=(
            team_data.description.strip()
            if team_data.description
            else None
        ),
        project_manager_id=team_data.project_manager_id,
    )

    try:
        db.add(new_team)
        db.flush()

        sync_designated_pm_permission(
            db=db,
            team_id=new_team.id,
            project_manager_id=new_team.project_manager_id,
        )

        db.commit()

        return get_team_with_relations(db, new_team.id)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A team with this name already exists",
        )

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to create team due to a database error",
        )


# --------------------------------------------------
# GET TEAMS ACCESSIBLE TO CURRENT USER
# --------------------------------------------------

def get_all_teams(
    db: Session,
    current_user: User,
) -> list[Team]:

    return get_accessible_teams(
        db=db,
        current_user=current_user,
    )


# --------------------------------------------------
# ADD TEAM MEMBER (MANAGE REQUIRED)
# --------------------------------------------------

def add_team_member(
    db: Session,
    team_id: int,
    user_id: int,
    current_user: User,
) -> TeamMember:

    authorize_team_access(
        db=db,
        current_user=current_user,
        team_id=team_id,
        required_permission="manage",
    )

    team = db.get(Team, team_id)

    if team.is_archived:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot add members to an archived team",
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
            detail="Cannot add an inactive user to a team",
        )

    membership = db.scalar(
        select(TeamMember).where(
            TeamMember.team_id == team_id,
            TeamMember.user_id == user_id,
        )
    )

    if membership:
        if membership.left_at is None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="User is already a member of this team",
            )

        membership.left_at = None

    else:
        membership = TeamMember(
            team_id=team_id,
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
            detail="Team membership already exists",
        )

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to add team member",
        )


# --------------------------------------------------
# GET TEAM MEMBERS (VIEW REQUIRED)
# --------------------------------------------------

def get_team_members(
    db: Session,
    team_id: int,
    current_user: User,
) -> list[dict]:

    team = authorize_team_access(
        db=db,
        current_user=current_user,
        team_id=team_id,
        required_permission="view",
    )

    statement = (
        select(
            TeamMember,
            Team.name,
            User.full_name,
            User.email,
            Role.name,
        )
        .join(Team, TeamMember.team_id == Team.id)
        .join(User, TeamMember.user_id == User.id)
        .join(Role, User.role_id == Role.id)
        .where(
            TeamMember.team_id == team_id,
            TeamMember.left_at.is_(None),
        )
        .order_by(TeamMember.joined_at.desc())
    )

    results = db.execute(statement).all()

    members = []

    for membership, team_name, user_name, email, role_name in results:
        members.append({
            "id": membership.id,
            "team_id": membership.team_id,
            "team_name": team_name,
            "user_id": membership.user_id,
            "user_name": user_name,
            "email": email,
            "role": role_name,
            "is_team_lead": (
                team.team_lead_id == membership.user_id
            ),
            "joined_at": membership.joined_at,
            "left_at": membership.left_at,
        })

    return members


# --------------------------------------------------
# REMOVE TEAM MEMBER (MANAGE REQUIRED)
# --------------------------------------------------

def remove_team_member(
    db: Session,
    team_id: int,
    user_id: int,
    current_user: User,
) -> TeamMember:

    team = authorize_team_access(
        db=db,
        current_user=current_user,
        team_id=team_id,
        required_permission="manage",
    )

    membership = db.scalar(
        select(TeamMember).where(
            TeamMember.team_id == team_id,
            TeamMember.user_id == user_id,
            TeamMember.left_at.is_(None),
        )
    )

    if not membership:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Active team membership not found",
        )

    if team.team_lead_id == user_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reassign the team lead before removing this member",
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
            detail="Unable to remove team member",
        )


# --------------------------------------------------
# ASSIGN TEAM LEAD (MANAGE REQUIRED)
# --------------------------------------------------

def assign_team_lead(
    db: Session,
    team_id: int,
    user_id: int,
    current_user: User,
) -> Team:

    team = authorize_team_access(
        db=db,
        current_user=current_user,
        team_id=team_id,
        required_permission="manage",
    )

    if team.is_archived:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot assign a lead to an archived team",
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
            detail="Cannot assign an inactive user as team lead",
        )

    membership = db.scalar(
        select(TeamMember).where(
            TeamMember.team_id == team_id,
            TeamMember.user_id == user_id,
            TeamMember.left_at.is_(None),
        )
    )

    if not membership:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Team lead must be an active member of the team",
        )

    try:
        team.team_lead_id = user_id

        db.commit()
        db.refresh(team)

        return team

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to assign team lead",
        )


# --------------------------------------------------
# ARCHIVE TEAM (MANAGE REQUIRED)
# --------------------------------------------------

def archive_team(
    db: Session,
    team_id: int,
    current_user: User,
) -> Team:

    team = authorize_team_access(
        db=db,
        current_user=current_user,
        team_id=team_id,
        required_permission="manage",
    )

    if team.is_archived:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Team is already archived",
        )

    try:
        team.is_archived = True

        db.commit()
        db.refresh(team)

        return team

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to archive team",
        )


# --------------------------------------------------
# UPDATE TEAM DETAILS (MANAGE REQUIRED)
# --------------------------------------------------

def update_team(
    db: Session,
    team_id: int,
    update_data: dict,
    current_user: User,
) -> Team:

    team = authorize_team_access(
        db=db,
        current_user=current_user,
        team_id=team_id,
        required_permission="manage",
    )

    if not update_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No update fields provided",
        )

    # Only Admin can change the designated Project Manager
    if "project_manager_id" in update_data:
        if not current_user.role or current_user.role.name != "Admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Admin can change the designated Project Manager",
            )

    if "is_archived" in update_data:
        if update_data["is_archived"] is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="is_archived cannot be null",
            )

    if team.is_archived:
        restoring = update_data.get("is_archived") is False

        if not restoring and (
            "name" in update_data
            or "description" in update_data
            or "project_manager_id" in update_data
        ):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Restore the team before editing its details",
            )

    # Validate the new Project Manager before modifying the team
    new_project_manager_id = None

    if "project_manager_id" in update_data:
        new_project_manager_id = update_data["project_manager_id"]

        if new_project_manager_id is not None:
            validate_project_manager(
                db=db,
                user_id=new_project_manager_id,
            )

    if "name" in update_data:
        name = update_data["name"]

        if name is None or not name.strip():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Team name cannot be empty",
            )

        name = name.strip()

        existing_team = db.scalar(
            select(Team).where(
                Team.name == name,
                Team.id != team_id,
            )
        )

        if existing_team:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A team with this name already exists",
            )

        team.name = name

    if "description" in update_data:
        description = update_data["description"]

        team.description = (
            description.strip() if description else None
        )

    if "is_archived" in update_data:
        team.is_archived = update_data["is_archived"]

    if "project_manager_id" in update_data:
        team.project_manager_id = new_project_manager_id
        sync_designated_pm_permission(
            db=db,
            team_id=team.id,
            project_manager_id=new_project_manager_id,
        )

    try:
        db.commit()
        return get_team_with_relations(db, team.id)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Unable to update team due to a database constraint",
        )

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to update team",
        )
