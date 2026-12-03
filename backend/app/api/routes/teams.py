
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.dependencies import require_roles
from app.db.session import get_db
from app.models.user import User

from app.schemas.team import (
    TeamCreate,
    TeamResponse,
    TeamMemberCreate,
    TeamMemberResponse,
    TeamMemberRemovalResponse,
    TeamLeadUpdate,
    TeamUpdate,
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


router = APIRouter(
    prefix="/teams",
    tags=["Team Management"],
)


# POST - Create a new team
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


# GET - Retrieve all active teams
@router.get(
    "/",
    response_model=list[TeamResponse],
)
def get_teams(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin")),
):
    return get_all_teams(db)


# POST - Add a member to a team
@router.post(
    "/{team_id}/members",
    response_model=TeamMemberResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_member_to_team(
    team_id: int,
    member_data: TeamMemberCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin")),
):
    member = add_team_member(
        db=db,
        team_id=team_id,
        user_id=member_data.user_id,
    )

    members = get_team_members(
        db=db,
        team_id=team_id,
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


# GET - Retrieve detailed active team members
@router.get(
    "/{team_id}/members",
    response_model=list[TeamMemberResponse],
)
def get_members(
    team_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin")),
):
    return get_team_members(
        db=db,
        team_id=team_id,
    )


# DELETE - Remove a member from a team (soft removal)
@router.delete(
    "/{team_id}/members/{user_id}",
    response_model=TeamMemberRemovalResponse,
)
def remove_member_from_team(
    team_id: int,
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin")),
):
    return remove_team_member(
        db=db,
        team_id=team_id,
        user_id=user_id,
    )


# PATCH - Assign or update team lead
@router.patch("/{team_id}/lead")
def update_team_lead(
    team_id: int,
    payload: TeamLeadUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin")),
):
    team = assign_team_lead(
        db=db,
        team_id=team_id,
        user_id=payload.user_id,
    )

    return {
        "message": "Team lead assigned successfully",
        "team_id": team.id,
        "team_lead_id": team.team_lead_id,
    }


# PATCH - Archive a team
@router.patch("/{team_id}/archive")
def archive_team_endpoint(
    team_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin")),
):
    team = archive_team(
        db=db,
        team_id=team_id,
    )

    return {
        "message": "Team archived successfully",
        "team_id": team.id,
        "team_name": team.name,
        "is_archived": team.is_archived,
    }


# PATCH - Update team details
@router.patch("/{team_id}")
def edit_team(
    team_id: int,
    payload: TeamUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("Admin")),
):
    team = update_team(
        db=db,
        team_id=team_id,
        update_data=payload.model_dump(exclude_unset=True),
    )

    return {
        "id": team.id,
        "name": team.name,
        "description": team.description,
        "team_lead_id": team.team_lead_id,
        "created_at": team.created_at,
        "is_archived": team.is_archived,
    }
