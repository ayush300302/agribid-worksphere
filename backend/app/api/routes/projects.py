
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user, require_roles
from app.db.session import get_db
from app.models.user import User

from app.schemas.project import (
    ProjectCreate,
    ProjectUpdate,
    ProjectResponse,
    ProjectOverviewResponse,
    ProjectMemberCreate,
    ProjectMemberPermissionUpdate,
    ProjectMemberResponse,
    ProjectMemberRemovalResponse,
)

from app.services.project import (
    create_project,
    get_all_projects,
    get_project_by_id,
    get_project_overview,
    update_project,
    archive_project,
    restore_project,
    add_project_member,
    get_project_members,
    update_project_member_permission,
    remove_project_member,
)


router = APIRouter(
    prefix="/projects",
    tags=["Project Management"],
)


# ---------------------------------------------------------
# CREATE PROJECT
# Admin and Project Manager
# ---------------------------------------------------------

@router.post(
    "/",
    response_model=ProjectResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_new_project(
    project_data: ProjectCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles("Admin", "Project Manager")
    ),
):
    return create_project(
        db=db,
        project_data=project_data,
        current_user=current_user,
    )


# ---------------------------------------------------------
# GET ALL ACCESSIBLE PROJECTS
# Admin, Project Manager, Developer, Tester
# ---------------------------------------------------------

@router.get(
    "/",
    response_model=list[ProjectResponse],
)
def get_projects(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_all_projects(
        db=db,
        current_user=current_user,
    )


@router.get(
    "/{project_id}/overview",
    response_model=ProjectOverviewResponse,
)
def get_project_overview_endpoint(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_project_overview(
        db=db,
        project_id=project_id,
        current_user=current_user,
    )


# ---------------------------------------------------------
# GET PROJECT DETAILS
# All authorized project viewers
# ---------------------------------------------------------

@router.get(
    "/{project_id}",
    response_model=ProjectResponse,
)
def get_project(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_project_by_id(
        db=db,
        project_id=project_id,
        current_user=current_user,
    )


# ---------------------------------------------------------
# UPDATE PROJECT
# Admin and Project Manager
# ---------------------------------------------------------

@router.patch(
    "/{project_id}",
    response_model=ProjectResponse,
)
def edit_project(
    project_id: int,
    payload: ProjectUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles("Admin", "Project Manager")
    ),
):
    return update_project(
        db=db,
        project_id=project_id,
        update_data=payload.model_dump(exclude_unset=True),
        current_user=current_user,
    )


# ---------------------------------------------------------
# ARCHIVE PROJECT
# Admin and Project Manager
# ---------------------------------------------------------

@router.patch(
    "/{project_id}/archive",
    response_model=ProjectResponse,
)
def archive_project_endpoint(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles("Admin", "Project Manager")
    ),
):
    return archive_project(
        db=db,
        project_id=project_id,
        current_user=current_user,
    )


# ---------------------------------------------------------
# RESTORE PROJECT
# Admin and Project Manager
# ---------------------------------------------------------

@router.patch(
    "/{project_id}/restore",
    response_model=ProjectResponse,
)
def restore_project_endpoint(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles("Admin", "Project Manager")
    ),
):
    return restore_project(
        db=db,
        project_id=project_id,
        current_user=current_user,
    )


# ---------------------------------------------------------
# ADD PROJECT MEMBER
# Admin and Project Manager
# ---------------------------------------------------------

@router.post(
    "/{project_id}/members",
    response_model=ProjectMemberResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_member_to_project(
    project_id: int,
    member_data: ProjectMemberCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles("Admin", "Project Manager")
    ),
):
    return add_project_member(
        db=db,
        project_id=project_id,
        user_id=member_data.user_id,
        current_user=current_user,
        can_create_tickets=member_data.can_create_tickets,
    )


# ---------------------------------------------------------
# GET PROJECT MEMBERS
# All authorized project viewers
# ---------------------------------------------------------

@router.get(
    "/{project_id}/members",
    response_model=list[ProjectMemberResponse],
)
def get_members(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_project_members(
        db=db,
        project_id=project_id,
        current_user=current_user,
    )


# ---------------------------------------------------------
# UPDATE PROJECT MEMBER TICKET CREATION PERMISSION
# Admin and Project Manager
# ---------------------------------------------------------

@router.patch(
    "/{project_id}/members/{user_id}",
    response_model=ProjectMemberResponse,
)
def update_member_permission(
    project_id: int,
    user_id: int,
    permission_data: ProjectMemberPermissionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles("Admin", "Project Manager")
    ),
):
    return update_project_member_permission(
        db=db,
        project_id=project_id,
        user_id=user_id,
        can_create_tickets=permission_data.can_create_tickets,
        current_user=current_user,
    )


# ---------------------------------------------------------
# REMOVE PROJECT MEMBER
# Admin and Project Manager
# ---------------------------------------------------------

@router.delete(
    "/{project_id}/members/{user_id}",
    response_model=ProjectMemberRemovalResponse,
)
def remove_member_from_project(
    project_id: int,
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles("Admin", "Project Manager")
    ),
):
    return remove_project_member(
        db=db,
        project_id=project_id,
        user_id=user_id,
        current_user=current_user,
    )
