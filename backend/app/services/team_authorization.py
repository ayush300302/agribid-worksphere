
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

    team_load_options = (
        selectinload(Team.project_manager),
        selectinload(Team.team_lead),
        selectinload(Team.projects),
        selectinload(Team.members)
        .selectinload(TeamMember.user)
        .selectinload(User.role),
    )

    if role_name == "Admin":
        statement = (
            select(Team)
            .options(*team_load_options)
            .where(Team.is_archived.is_(False))
            .order_by(Team.created_at.desc())
        )

    elif role_name == "Project Manager":
        statement = (
            select(Team)
            .options(*team_load_options)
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
            .options(*team_load_options)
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

    teams = list(db.scalars(statement).unique().all())
    for team in teams:
        active_members = [
            member
            for member in (team.members or [])
            if member.left_at is None and member.user is not None
        ]
        active_members.sort(
            key=lambda member: (
                0 if team.team_lead_id == member.user_id else 1,
                member.user.full_name.lower(),
            )
        )
        team.is_member = any(
            member.user_id == current_user.id for member in active_members
        )
        team.project_count = sum(
            1
            for project in (team.projects or [])
            if project.status != "Archived"
        )
        team.members_preview = [
            {
                "user_id": member.user_id,
                "full_name": member.user.full_name,
                "email": member.user.email,
                "role": (
                    "Team Lead"
                    if team.team_lead_id == member.user_id
                    else (member.user.role.name if member.user.role else "Member")
                ),
                "is_team_lead": team.team_lead_id == member.user_id,
            }
            for member in active_members
        ]

    return teams
