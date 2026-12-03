
from datetime import datetime, timezone
from fastapi import HTTPException
from app.models.team import Team
from app.models.team_member import TeamMember
from app.models.user import User
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from app.models.team import Team
from app.models.team_member import TeamMember
from app.models.user import User
from app.models.role import Role
from app.schemas.team import TeamCreate


# Create a new team
def create_team(db: Session, team_data: TeamCreate) -> Team:
    team_name = team_data.name.strip()

    existing_team = db.scalar(
        select(Team).where(Team.name == team_name)
    )

    if existing_team:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A team with this name already exists",
        )

    new_team = Team(
        name=team_name,
        description=(
            team_data.description.strip()
            if team_data.description
            else None
        ),
    )

    try:
        db.add(new_team)
        db.commit()
        db.refresh(new_team)
        return new_team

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


# Retrieve all active teams
def get_all_teams(db: Session) -> list[Team]:
    teams = db.scalars(
        select(Team)
        .where(Team.is_archived.is_(False))
        .order_by(Team.created_at.desc())
    ).all()

    return list(teams)


# Add a member to a team
def add_team_member(
    db: Session,
    team_id: int,
    user_id: int,
) -> TeamMember:

    # Check whether the team exists
    team = db.get(Team, team_id)

    if not team:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Team not found",
        )

    if team.is_archived:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot add members to an archived team",
        )

    # Check whether the user exists
    user = db.get(User, user_id)

    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    # Check whether the user is active
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot add an inactive user to a team",
        )

    # Check existing membership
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

        # Reactivate previous membership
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



# Retrieve detailed active team members
def get_team_members(
    db: Session,
    team_id: int,
) -> list[dict]:

    # Check whether the team exists
    team = db.get(Team, team_id)

    if not team:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Team not found",
        )

    # Join membership, team, user and role tables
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

# Remove a member from a team (soft removal)
def remove_team_member(
    db: Session,
    team_id: int,
    user_id: int,
) -> TeamMember:

    # Check whether the team exists
    team = db.get(Team, team_id)

    if not team:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Team not found",
        )

    # Find active membership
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

    # Prevent removing the current team lead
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
def assign_team_lead(db: Session, team_id: int, user_id: int):
    # Check whether the team exists
    team = db.query(Team).filter(Team.id == team_id).first()

    if not team:
        raise HTTPException(
            status_code=404,
            detail="Team not found"
        )

    if team.is_archived:
        raise HTTPException(
            status_code=400,
            detail="Cannot assign a lead to an archived team"
        )

    # Check whether the user exists
    user = db.query(User).filter(User.id == user_id).first()

    if not user:
        raise HTTPException(
            status_code=404,
            detail="User not found"
        )

    if not user.is_active:
        raise HTTPException(
            status_code=400,
            detail="Cannot assign an inactive user as team lead"
        )

    # Check whether the user is an active team member
    membership = (
        db.query(TeamMember)
        .filter(
            TeamMember.team_id == team_id,
            TeamMember.user_id == user_id,
            TeamMember.left_at.is_(None)
        )
        .first()
    )

    if not membership:
        raise HTTPException(
            status_code=400,
            detail="Team lead must be an active member of the team"
        )

    # Assign or change team lead
    team.team_lead_id = user_id

    db.commit()
    db.refresh(team)

    return team

# Archive a team (soft archive)
def archive_team(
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


# Update team details, archive or restore a team
def update_team(
    db: Session,
    team_id: int,
    update_data: dict,
) -> Team:

    team = db.get(Team, team_id)

    if not team:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Team not found",
        )

    if not update_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No update fields provided",
        )

    # Validate archive status if supplied
    if "is_archived" in update_data:
        if update_data["is_archived"] is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="is_archived cannot be null",
            )

    # Archived teams can only be restored, not edited
    if team.is_archived:
        restoring = update_data.get("is_archived") is False

        if not restoring and (
            "name" in update_data or "description" in update_data
        ):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Restore the team before editing its details",
            )

    # Update team name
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

    # Update description
    if "description" in update_data:
        description = update_data["description"]

        team.description = (
            description.strip() if description else None
        )

    # Archive or restore
    if "is_archived" in update_data:
        team.is_archived = update_data["is_archived"]

    try:
        db.commit()
        db.refresh(team)
        return team

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to update team",
        )
