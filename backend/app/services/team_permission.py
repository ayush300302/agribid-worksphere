
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from app.models.team import Team
from app.models.team_permission import TeamPermission
from app.models.user import User


def validate_team_permission_target(
    db: Session,
    team_id: int,
    user_id: int,
):
    team = db.get(Team, team_id)

    if not team:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Team not found",
        )

    if team.is_archived:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot grant permissions to an archived team",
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
            detail="Cannot grant permissions to an inactive user",
        )

    if user.role.name != "Project Manager":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Team permissions can only be granted to Project Managers",
        )

    return team, user


def grant_team_permission(
    db: Session,
    team_id: int,
    user_id: int,
    permission: str,
) -> TeamPermission:

    validate_team_permission_target(db, team_id, user_id)

    if permission not in {"view", "manage"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Permission must be either 'view' or 'manage'",
        )

    existing = db.scalar(
        select(TeamPermission).where(
            TeamPermission.team_id == team_id,
            TeamPermission.user_id == user_id,
        )
    )

    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This Project Manager already has permission for this team",
        )

    permission_record = TeamPermission(
        team_id=team_id,
        user_id=user_id,
        permission=permission,
    )

    try:
        db.add(permission_record)
        db.commit()
        db.refresh(permission_record)

        return permission_record

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Team permission already exists",
        )

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to grant team permission",
        )


def get_team_permissions(
    db: Session,
    team_id: int,
) -> list[TeamPermission]:

    team = db.get(Team, team_id)

    if not team:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Team not found",
        )

    permissions = db.scalars(
        select(TeamPermission)
        .where(TeamPermission.team_id == team_id)
        .order_by(TeamPermission.created_at.desc())
    ).all()

    return list(permissions)


def update_team_permission(
    db: Session,
    team_id: int,
    user_id: int,
    permission: str,
) -> TeamPermission:

    if permission not in {"view", "manage"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Permission must be either 'view' or 'manage'",
        )

    validate_team_permission_target(db, team_id, user_id)

    permission_record = db.scalar(
        select(TeamPermission).where(
            TeamPermission.team_id == team_id,
            TeamPermission.user_id == user_id,
        )
    )

    if not permission_record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Team permission not found",
        )

    try:
        permission_record.permission = permission

        db.commit()
        db.refresh(permission_record)

        return permission_record

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to update team permission",
        )


def revoke_team_permission(
    db: Session,
    team_id: int,
    user_id: int,
) -> None:

    permission_record = db.scalar(
        select(TeamPermission).where(
            TeamPermission.team_id == team_id,
            TeamPermission.user_id == user_id,
        )
    )

    if not permission_record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Team permission not found",
        )

    try:
        db.delete(permission_record)
        db.commit()

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to revoke team permission",
        )
