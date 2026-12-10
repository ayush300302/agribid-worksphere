
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user, require_roles
from app.db.session import get_db

from app.models.user import User
from app.models.role import Role
from app.models.team_member import TeamMember
from app.models.team_permission import TeamPermission

from app.schemas.auth import UserResponse

from app.schemas.team import (
    TeamCreate,
    TeamResponse,
    TeamMemberCreate,
    TeamMemberResponse,
    TeamMemberRemovalResponse,
    TeamLeadUpdate,
    TeamUpdate,
)

from app.schemas.team_permission import (
    TeamPermissionCreate,
    TeamPermissionUpdate,
    TeamPermissionResponse,
)

from app.services.team import (
    create_team,
    get_all_teams,
    add_team_member,
    get_team_members,
    remove_team_member,
    assign_team_lead,
    archive_team,
    update_team,
)

from app.services.team_permission import (
    grant_team_permission,
    get_team_permissions,
    update_team_permission,
    revoke_team_permission,
)

from app.services.team_authorization import authorize_team_access


router = APIRouter(
    prefix="/teams",
    tags=["Team Management"],
)


# --------------------------------------------------
# TEAM PERMISSION MANAGEMENT (ADMIN ONLY)
# --------------------------------------------------

@router.post(
    "/{team_id}/permissions",
    response_model=TeamPermissionResponse,
    status_code=status.HTTP_201_CREATED,
)
def grant_permission(
    team_id: int,
    payload: TeamPermissionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin")),
):
    return grant_team_permission(
        db=db,
        team_id=team_id,
        user_id=payload.user_id,
        permission=payload.permission,
    )


@router.get(
    "/{team_id}/permissions",
    response_model=list[TeamPermissionResponse],
)
def list_permissions(
    team_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin")),
):
    return get_team_permissions(
        db=db,
        team_id=team_id,
    )


@router.patch(
    "/{team_id}/permissions/{user_id}",
    response_model=TeamPermissionResponse,
)
def change_permission(
    team_id: int,
    user_id: int,
    payload: TeamPermissionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin")),
):
    return update_team_permission(
        db=db,
        team_id=team_id,
        user_id=user_id,
        permission=payload.permission,
    )


@router.delete(
    "/{team_id}/permissions/{user_id}",
)
def remove_permission(
    team_id: int,
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin")),
):
    revoke_team_permission(
        db=db,
        team_id=team_id,
        user_id=user_id,
    )

    return {
        "message": "Team permission revoked successfully",
        "team_id": team_id,
        "user_id": user_id,
    }


# --------------------------------------------------
# CREATE TEAM (ADMIN ONLY)
# --------------------------------------------------

@router.post(
    "/",
    response_model=TeamResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_new_team(
    team_data: TeamCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin")),
):
    return create_team(db, team_data)


# --------------------------------------------------
# GET ACCESSIBLE TEAMS
# --------------------------------------------------

@router.get(
    "/",
    response_model=list[TeamResponse],
)
def get_teams(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_all_teams(
        db=db,
        current_user=current_user,
    )


# --------------------------------------------------
# GET CURRENT USER'S TEAM PERMISSION
# --------------------------------------------------

@router.get("/{team_id}/my-permission")
def get_my_team_permission(
    team_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    team = authorize_team_access(
        db=db,
        current_user=current_user,
        team_id=team_id,
        required_permission="view",
    )

    if current_user.role.name == "Admin":
        permission = "manage"

    elif current_user.role.name == "Project Manager":
        if team.project_manager_id == current_user.id:
            permission = "manage"
        else:
            permission_record = db.scalar(
                select(TeamPermission).where(
                    TeamPermission.team_id == team_id,
                    TeamPermission.user_id == current_user.id,
                )
            )

            if not permission_record:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="You do not have permission to access this team",
                )

            permission = permission_record.permission

    else:
        permission = "view"

    return {
        "team_id": team.id,
        "permission": permission,
        "can_manage": permission == "manage",
    }


# --------------------------------------------------
# GET ELIGIBLE TEAM MEMBERS
# ADMIN OR PROJECT MANAGER WITH MANAGE PERMISSION
# --------------------------------------------------

@router.get(
    "/{team_id}/eligible-members",
    response_model=list[UserResponse],
)
def get_eligible_team_members(
    team_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    team = authorize_team_access(
        db=db,
        current_user=current_user,
        team_id=team_id,
        required_permission="manage",
    )

    if team.is_archived:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot retrieve eligible members for an archived team",
        )

    active_membership_exists = (
        select(TeamMember.id)
        .where(
            TeamMember.team_id == team_id,
            TeamMember.user_id == User.id,
            TeamMember.left_at.is_(None),
        )
        .exists()
    )

    users = db.scalars(
        select(User)
        .join(Role, User.role_id == Role.id)
        .where(
            User.is_active.is_(True),
            Role.name.in_(["Developer", "Tester"]),
            ~active_membership_exists,
        )
        .order_by(User.full_name)
    ).all()

    return [
        {
            "id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "role_id": user.role_id,
            "role": user.role.name,
            "is_active": user.is_active,
        }
        for user in users
    ]


# --------------------------------------------------
# ADD TEAM MEMBER (MANAGE REQUIRED)
# --------------------------------------------------

@router.post(
    "/{team_id}/members",
    response_model=TeamMemberResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_member_to_team(
    team_id: int,
    member_data: TeamMemberCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    member = add_team_member(
        db=db,
        team_id=team_id,
        user_id=member_data.user_id,
        current_user=current_user,
    )

    members = get_team_members(
        db=db,
        team_id=team_id,
        current_user=current_user,
    )

    member_details = next(
        (item for item in members if item["id"] == member.id),
        None,
    )

    if member_details is None:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Member was added but could not be retrieved",
        )

    return member_details


# --------------------------------------------------
# GET TEAM MEMBERS (VIEW OR MANAGE REQUIRED)
# --------------------------------------------------

@router.get(
    "/{team_id}/members",
    response_model=list[TeamMemberResponse],
)
def get_members(
    team_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_team_members(
        db=db,
        team_id=team_id,
        current_user=current_user,
    )


# --------------------------------------------------
# REMOVE TEAM MEMBER (MANAGE REQUIRED)
# --------------------------------------------------

@router.delete(
    "/{team_id}/members/{user_id}",
    response_model=TeamMemberRemovalResponse,
)
def remove_member_from_team(
    team_id: int,
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return remove_team_member(
        db=db,
        team_id=team_id,
        user_id=user_id,
        current_user=current_user,
    )


# --------------------------------------------------
# ASSIGN TEAM LEAD (MANAGE REQUIRED)
# --------------------------------------------------

@router.patch("/{team_id}/lead")
def update_team_lead(
    team_id: int,
    payload: TeamLeadUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    team = assign_team_lead(
        db=db,
        team_id=team_id,
        user_id=payload.user_id,
        current_user=current_user,
    )

    return {
        "message": "Team lead assigned successfully",
        "team_id": team.id,
        "team_lead_id": team.team_lead_id,
    }


# --------------------------------------------------
# ARCHIVE TEAM (MANAGE REQUIRED)
# --------------------------------------------------

@router.patch("/{team_id}/archive")
def archive_team_endpoint(
    team_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    team = archive_team(
        db=db,
        team_id=team_id,
        current_user=current_user,
    )

    return {
        "message": "Team archived successfully",
        "team_id": team.id,
        "team_name": team.name,
        "is_archived": team.is_archived,
    }


# --------------------------------------------------
# UPDATE TEAM DETAILS (MANAGE REQUIRED)
# --------------------------------------------------

@router.patch(
    "/{team_id}",
    response_model=TeamResponse,
)
def edit_team(
    team_id: int,
    payload: TeamUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    team = update_team(
        db=db,
        team_id=team_id,
        update_data=payload.model_dump(exclude_unset=True),
        current_user=current_user,
    )

    return team
