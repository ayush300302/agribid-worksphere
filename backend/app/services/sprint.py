from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, selectinload

from app.models.project import Project
from app.models.project_member import ProjectMember
from app.models.sprint import Sprint
from app.models.ticket import Ticket
from app.models.user import User
from app.schemas.sprint import (
    SprintCompleteRequest,
    SprintCreate,
    SprintUpdate,
)
from app.services.notification import create_notifications_for_users
from app.services.project import authorize_project_access, get_project_or_404
from app.services.ticket import create_ticket_activity


def _sprint_load_options():
    return (
        selectinload(Sprint.project),
        selectinload(Sprint.created_by),
    )


def get_sprint_or_404(db: Session, sprint_id: int) -> Sprint:
    sprint = db.scalar(
        select(Sprint)
        .options(*_sprint_load_options())
        .where(Sprint.id == sprint_id)
    )
    if not sprint:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Sprint not found",
        )
    return sprint


def _serialize_sprints(db: Session, sprints: list[Sprint]) -> list[dict]:
    if not sprints:
        return []

    sprint_ids = [s.id for s in sprints]
    rows = db.execute(
        select(
            Ticket.sprint_id,
            Ticket.status,
            func.count(Ticket.id),
        )
        .where(
            Ticket.sprint_id.in_(sprint_ids),
            Ticket.is_deleted.is_(False),
        )
        .group_by(Ticket.sprint_id, Ticket.status)
    ).all()

    counts: dict[int, dict[str, int]] = {
        sid: {"total": 0, "completed": 0, "pending": 0}
        for sid in sprint_ids
    }
    for sid, ticket_status, cnt in rows:
        if sid not in counts:
            continue
        if ticket_status == "Cancelled":
            continue
        counts[sid]["total"] += cnt
        if ticket_status == "Done":
            counts[sid]["completed"] += cnt
        else:
            counts[sid]["pending"] += cnt

    result: list[dict] = []
    for sprint in sprints:
        stat = counts.get(sprint.id, {"total": 0, "completed": 0, "pending": 0})
        total = stat["total"]
        completed = stat["completed"]
        pending = stat["pending"]
        pct = round((completed / total) * 100.0, 1) if total > 0 else 0.0

        result.append(
            {
                "id": sprint.id,
                "project_id": sprint.project_id,
                "project_key": sprint.project_key,
                "project_name": sprint.project_name,
                "name": sprint.name,
                "goal": sprint.goal,
                "start_date": sprint.start_date,
                "end_date": sprint.end_date,
                "status": sprint.status,
                "created_by_id": sprint.created_by_id,
                "created_by_name": sprint.created_by_name,
                "started_at": sprint.started_at,
                "completed_at": sprint.completed_at,
                "created_at": sprint.created_at,
                "updated_at": sprint.updated_at,
                "total_tickets": total,
                "completed_tickets": completed,
                "pending_tickets": pending,
                "progress_percentage": pct,
            }
        )
    return result


def list_sprints(
    db: Session,
    current_user: User,
    project_id: int | None = None,
    status_filter: str | None = None,
) -> list[dict]:
    if not current_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is inactive",
        )

    role_name = current_user.role.name.lower()
    stmt = (
        select(Sprint)
        .options(*_sprint_load_options())
        .join(Project, Sprint.project_id == Project.id)
        .where(Project.status != "Archived")
    )

    if role_name == "admin":
        pass
    elif role_name == "project manager":
        stmt = stmt.where(Project.project_manager_id == current_user.id)
    elif role_name in {"developer", "tester"}:
        stmt = stmt.join(
            ProjectMember,
            ProjectMember.project_id == Project.id,
        ).where(
            ProjectMember.user_id == current_user.id,
            ProjectMember.left_at.is_(None),
        )
    else:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to view sprints",
        )

    if project_id is not None:
        stmt = stmt.where(Sprint.project_id == project_id)

    if status_filter:
        stmt = stmt.where(Sprint.status == status_filter)

    sprints = list(
        db.scalars(
            stmt.order_by(Sprint.created_at.desc(), Sprint.id.desc())
        )
        .unique()
        .all()
    )
    return _serialize_sprints(db, sprints)


def get_sprint_detail(
    db: Session,
    sprint_id: int,
    current_user: User,
) -> dict:
    sprint = get_sprint_or_404(db, sprint_id)
    project = get_project_or_404(db, sprint.project_id)
    authorize_project_access(db, project, current_user)
    return _serialize_sprints(db, [sprint])[0]


def create_sprint(
    db: Session,
    sprint_data: SprintCreate,
    current_user: User,
) -> dict:
    project = get_project_or_404(db, sprint_data.project_id)
    authorize_project_access(db, project, current_user, require_manage=True)

    if project.status == "Archived":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot create sprints in an archived project",
        )

    name = sprint_data.name.strip()
    if not name:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Sprint name cannot be empty",
        )

    sprint = Sprint(
        project_id=project.id,
        name=name,
        goal=sprint_data.goal.strip() if sprint_data.goal else None,
        start_date=sprint_data.start_date,
        end_date=sprint_data.end_date,
        status="Planning",
        created_by_id=current_user.id,
    )

    try:
        db.add(sprint)
        db.commit()
        created = get_sprint_or_404(db, sprint.id)
        return _serialize_sprints(db, [created])[0]
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to create sprint",
        )


def update_sprint(
    db: Session,
    sprint_id: int,
    sprint_data: SprintUpdate,
    current_user: User,
) -> dict:
    sprint = get_sprint_or_404(db, sprint_id)
    project = get_project_or_404(db, sprint.project_id)
    authorize_project_access(db, project, current_user, require_manage=True)

    if sprint.status == "Completed":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Completed sprints cannot be edited",
        )

    updates = sprint_data.model_dump(exclude_unset=True)
    if "name" in updates:
        if not updates["name"] or not updates["name"].strip():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Sprint name cannot be empty",
            )
        sprint.name = updates["name"].strip()

    if "goal" in updates:
        sprint.goal = updates["goal"].strip() if updates["goal"] else None

    new_start = updates.get("start_date", sprint.start_date)
    new_end = updates.get("end_date", sprint.end_date)
    if new_start and new_end and new_end < new_start:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="End date cannot be earlier than start date",
        )
    sprint.start_date = new_start
    sprint.end_date = new_end

    try:
        db.commit()
        refreshed = get_sprint_or_404(db, sprint.id)
        return _serialize_sprints(db, [refreshed])[0]
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to update sprint",
        )


def start_sprint(
    db: Session,
    sprint_id: int,
    current_user: User,
) -> dict:
    sprint = get_sprint_or_404(db, sprint_id)
    project = get_project_or_404(db, sprint.project_id)
    authorize_project_access(db, project, current_user, require_manage=True)

    if project.status == "Archived":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot start a sprint in an archived project",
        )

    if sprint.status != "Planning":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only Planning sprints can be started",
        )

    other_active = db.scalar(
        select(Sprint).where(
            Sprint.project_id == sprint.project_id,
            Sprint.status == "Active",
            Sprint.id != sprint.id,
        )
    )
    if other_active:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Sprint '{other_active.name}' is already Active in this project. "
                "Complete it before starting another sprint."
            ),
        )

    sprint.status = "Active"
    sprint.started_at = datetime.now(timezone.utc)

    member_ids = list(
        db.scalars(
            select(ProjectMember.user_id).where(
                ProjectMember.project_id == project.id,
                ProjectMember.left_at.is_(None),
            )
        ).all()
    )
    create_notifications_for_users(
        db=db,
        recipient_ids=[*member_ids, project.project_manager_id],
        notification_type="SPRINT_STARTED",
        title=f"Sprint Started: {sprint.name}",
        message=f"{current_user.full_name} started sprint '{sprint.name}' in {project.key}.",
        actor_id=current_user.id,
        project_id=project.id,
    )

    try:
        db.commit()
        refreshed = get_sprint_or_404(db, sprint.id)
        return _serialize_sprints(db, [refreshed])[0]
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to start sprint",
        )


def complete_sprint(
    db: Session,
    sprint_id: int,
    complete_data: SprintCompleteRequest,
    current_user: User,
) -> dict:
    sprint = get_sprint_or_404(db, sprint_id)
    project = get_project_or_404(db, sprint.project_id)
    authorize_project_access(db, project, current_user, require_manage=True)

    if sprint.status != "Active":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only Active sprints can be completed",
        )

    target_sprint: Sprint | None = None
    if complete_data.incomplete_action == "move_to_sprint":
        if not complete_data.target_sprint_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="target_sprint_id is required when moving incomplete tickets to another sprint",
            )
        target_sprint = get_sprint_or_404(db, complete_data.target_sprint_id)
        if target_sprint.project_id != sprint.project_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Target sprint must belong to the same project",
            )
        if target_sprint.id == sprint.id or target_sprint.status == "Completed":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Target sprint must be an open Planning or Active sprint",
            )

    incomplete_tickets = list(
        db.scalars(
            select(Ticket).where(
                Ticket.sprint_id == sprint.id,
                Ticket.is_deleted.is_(False),
                Ticket.status.notin_(("Done", "Cancelled")),
            )
        ).all()
    )

    for item in incomplete_tickets:
        if target_sprint:
            item.sprint_id = target_sprint.id
            desc = (
                f"Moved incomplete ticket from completed sprint '{sprint.name}' "
                f"to sprint '{target_sprint.name}'"
            )
        else:
            item.sprint_id = None
            desc = (
                f"Returned incomplete ticket to Backlog after completing sprint "
                f"'{sprint.name}'"
            )
        create_ticket_activity(
            db=db,
            ticket_id=item.id,
            user_id=current_user.id,
            activity_type="SPRINT_CHANGED",
            description=desc,
            activity_metadata={
                "old_sprint_id": sprint.id,
                "new_sprint_id": target_sprint.id if target_sprint else None,
            },
        )

    sprint.status = "Completed"
    sprint.completed_at = datetime.now(timezone.utc)

    member_ids = list(
        db.scalars(
            select(ProjectMember.user_id).where(
                ProjectMember.project_id == project.id,
                ProjectMember.left_at.is_(None),
            )
        ).all()
    )
    create_notifications_for_users(
        db=db,
        recipient_ids=[*member_ids, project.project_manager_id],
        notification_type="SPRINT_COMPLETED",
        title=f"Sprint Completed: {sprint.name}",
        message=(
            f"{current_user.full_name} completed sprint '{sprint.name}' in {project.key} "
            f"({len(incomplete_tickets)} incomplete ticket(s) handled)."
        ),
        actor_id=current_user.id,
        project_id=project.id,
    )

    try:
        db.commit()
        refreshed = get_sprint_or_404(db, sprint.id)
        return _serialize_sprints(db, [refreshed])[0]
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to complete sprint",
        )


def add_tickets_to_sprint(
    db: Session,
    sprint_id: int,
    ticket_ids: list[int],
    current_user: User,
) -> dict:
    sprint = get_sprint_or_404(db, sprint_id)
    project = get_project_or_404(db, sprint.project_id)
    authorize_project_access(db, project, current_user, require_manage=True)

    if project.status == "Archived" or sprint.status == "Completed":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot add tickets to a completed sprint or archived project",
        )

    unique_ids = list(dict.fromkeys(ticket_ids))
    tickets = list(
        db.scalars(
            select(Ticket).where(
                Ticket.id.in_(unique_ids),
                Ticket.is_deleted.is_(False),
            )
        ).all()
    )
    if len(tickets) != len(unique_ids):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="One or more tickets were not found",
        )

    for item in tickets:
        if item.project_id != sprint.project_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="All tickets must belong to the same project as the sprint",
            )
        if item.sprint_id != sprint.id:
            old_sid = item.sprint_id
            item.sprint_id = sprint.id
            create_ticket_activity(
                db=db,
                ticket_id=item.id,
                user_id=current_user.id,
                activity_type="SPRINT_CHANGED",
                description=f"Added ticket to sprint '{sprint.name}'",
                activity_metadata={
                    "old_sprint_id": old_sid,
                    "new_sprint_id": sprint.id,
                },
            )

    try:
        db.commit()
        refreshed = get_sprint_or_404(db, sprint.id)
        return _serialize_sprints(db, [refreshed])[0]
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to add tickets to sprint",
        )


def remove_tickets_from_sprint(
    db: Session,
    sprint_id: int,
    ticket_ids: list[int],
    current_user: User,
) -> dict:
    sprint = get_sprint_or_404(db, sprint_id)
    project = get_project_or_404(db, sprint.project_id)
    authorize_project_access(db, project, current_user, require_manage=True)

    if sprint.status == "Completed":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot modify tickets in a completed sprint",
        )

    unique_ids = list(dict.fromkeys(ticket_ids))
    tickets = list(
        db.scalars(
            select(Ticket).where(
                Ticket.id.in_(unique_ids),
                Ticket.sprint_id == sprint.id,
                Ticket.is_deleted.is_(False),
            )
        ).all()
    )

    for item in tickets:
        item.sprint_id = None
        create_ticket_activity(
            db=db,
            ticket_id=item.id,
            user_id=current_user.id,
            activity_type="SPRINT_CHANGED",
            description=f"Removed ticket from sprint '{sprint.name}' to Backlog",
            activity_metadata={
                "old_sprint_id": sprint.id,
                "new_sprint_id": None,
            },
        )

    try:
        db.commit()
        refreshed = get_sprint_or_404(db, sprint.id)
        return _serialize_sprints(db, [refreshed])[0]
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to remove tickets from sprint",
        )


def delete_sprint(
    db: Session,
    sprint_id: int,
    current_user: User,
) -> dict:
    sprint = get_sprint_or_404(db, sprint_id)
    project = get_project_or_404(db, sprint.project_id)
    authorize_project_access(db, project, current_user, require_manage=True)

    if sprint.status != "Planning":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only Planning sprints can be deleted",
        )

    assigned = list(
        db.scalars(select(Ticket).where(Ticket.sprint_id == sprint.id)).all()
    )
    for item in assigned:
        item.sprint_id = None

    try:
        db.delete(sprint)
        db.commit()
        return {"message": f"Sprint '{sprint.name}' deleted"}
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to delete sprint",
        )
