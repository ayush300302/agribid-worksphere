
from fastapi import HTTPException, status
from sqlalchemy import select, or_
from sqlalchemy.orm import Session, selectinload

from app.models.team import Team
from app.models.team_member import TeamMember
from app.models.team_permission import TeamPermission
from app.models.user import User


PERMISSION_LEVELS = {
    "view": 1,
    "manage": 2,
}


def authorize_team_access(
    db: Session,
    current_user: User,
    team_id: int,
    required_permission: str = "view",
) -> Team:
    """
    Verify whether a user can access a specific team.

    Admin:
        Full access to every team.

    Project Manager:
        Access through TeamPermission records.

    Developer / Tester:
        View access through active team membership only.
        They cannot manage teams.
    """

    if required_permission not in PERMISSION_LEVELS:
        raise ValueError("Invalid team permission level")

    team = db.get(Team, team_id)

    if team is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Team not found",
        )

    role_name = current_user.role.name

    # Admin has unrestricted access.
    if role_name == "Admin":
        return team

    # Project Managers use explicit team permissions or designated team ownership.
    if role_name == "Project Manager":
        if team.project_manager_id == current_user.id:
            return team

        permission_record = db.scalar(
            select(TeamPermission).where(
                TeamPermission.team_id == team_id,
                TeamPermission.user_id == current_user.id,
            )
        )

        if permission_record is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to access this team",
            )

        granted_level = PERMISSION_LEVELS.get(
            permission_record.permission,
            0,
        )

        required_level = PERMISSION_LEVELS[required_permission]

        if granted_level < required_level:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"This action requires '{required_permission}' team permission",
            )

        return team

    # Developers and Testers can view teams they actively belong to.
    if role_name in {"Developer", "Tester"}:

        if required_permission != "view":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Admins and authorized Project Managers can manage teams",
            )

        membership = db.scalar(
            select(TeamMember).where(
                TeamMember.team_id == team_id,
                TeamMember.user_id == current_user.id,
                TeamMember.left_at.is_(None),
            )
        )

        if membership is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are not an active member of this team",
            )

        return team

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="You do not have permission to access teams",
    )


def get_accessible_teams(
    db: Session,
    current_user: User,
) -> list[Team]:
    """
    Return active teams accessible to the current user.

    Admin:
        All active teams.

    Project Manager:
        Teams with an explicit permission record.

    Developer / Tester:
        Teams with active membership.
    """

    role_name = current_user.role.name

    if role_name == "Admin":
        statement = (
            select(Team)
            .options(
                selectinload(Team.project_manager),
                selectinload(Team.team_lead),
            )
            .where(Team.is_archived.is_(False))
            .order_by(Team.created_at.desc())
        )

    elif role_name == "Project Manager":
        statement = (
            select(Team)
            .options(
                selectinload(Team.project_manager),
                selectinload(Team.team_lead),
            )
            .outerjoin(
                TeamPermission,
                TeamPermission.team_id == Team.id,
            )
            .where(
                or_(
                    TeamPermission.user_id == current_user.id,
                    Team.project_manager_id == current_user.id,
                ),
                Team.is_archived.is_(False),
            )
            .order_by(Team.created_at.desc())
        )

    elif role_name in {"Developer", "Tester"}:
        statement = (
            select(Team)
            .options(
                selectinload(Team.project_manager),
                selectinload(Team.team_lead),
            )
            .join(
                TeamMember,
                TeamMember.team_id == Team.id,
            )
            .where(
                TeamMember.user_id == current_user.id,
                TeamMember.left_at.is_(None),
                Team.is_archived.is_(False),
            )
            .order_by(Team.created_at.desc())
        )

    else:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access teams",
        )

    return list(db.scalars(statement).unique().all())
