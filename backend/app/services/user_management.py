from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
import hashlib
import io
import re
import secrets
import smtplib
from typing import Any

from fastapi import HTTPException, status
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill
from sqlalchemy import select, update
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import hash_password
from app.models.project import Project
from app.models.project_member import ProjectMember
from app.models.role import Role
from app.models.team import Team
from app.models.team_member import TeamMember
from app.models.user import User
from app.models.user_invitation import UserInvitation
from app.schemas.auth import UserUpdate


VALID_ROLES = {"Admin", "Project Manager", "Developer", "Tester"}
VALID_STATUSES = {"Active", "Inactive", "Pending"}
EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

EXPORT_HEADERS = [
    "User ID",
    "Full Name",
    "Email",
    "Role",
    "Account Status",
    "Created At",
    "Updated At",
    "Last Login",
]


def _send_invitation_email(to_email: str, full_name: str, invite_url: str) -> bool:
    """Send invitation email via SMTP; falls back to console logging if SMTP is unset.
    Returns True if sent via SMTP, False if logged in dev fallback mode.
    """
    if settings.SMTP_HOST and settings.SMTP_USER and settings.SMTP_PASSWORD:
        msg = EmailMessage()
        msg["Subject"] = "AgriBid WorkSphere — Activate Your Account"
        msg["From"] = settings.SMTP_FROM_EMAIL or settings.SMTP_USER
        msg["To"] = to_email
        msg.set_content(
            f"Hello {full_name},\n\n"
            "You have been invited to AgriBid WorkSphere.\n"
            "Click the link below to set your password and activate your account "
            "(valid for 48 hours):\n\n"
            f"{invite_url}\n"
        )
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
            server.starttls()
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)
        return True

    print(f"[DEV USER INVITE] {to_email} -> {invite_url}")
    return False


def create_invitation_for_user(db: Session, user: User) -> dict[str, Any]:
    """Invalidate any old unused invites, create a fresh 48h SHA-256 token, and send email."""
    now = datetime.now(timezone.utc)
    db.execute(
        update(UserInvitation)
        .where(
            UserInvitation.user_id == user.id,
            UserInvitation.accepted_at.is_(None),
        )
        .values(accepted_at=now)
    )

    raw_token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
    expires_at = now + timedelta(hours=48)

    invite = UserInvitation(
        user_id=user.id,
        token_hash=token_hash,
        expires_at=expires_at,
    )
    db.add(invite)
    db.flush()

    frontend_base = settings.FRONTEND_URL.rstrip("/")
    invite_url = f"{frontend_base}/accept-invite?token={raw_token}"

    sent_via_smtp = False
    try:
        sent_via_smtp = _send_invitation_email(user.email, user.full_name, invite_url)
    except Exception as exc:
        print(f"[INVITE EMAIL WARNING] Failed to send SMTP email to {user.email}: {exc}")

    return {
        "sent_via_smtp": sent_via_smtp,
        "invite_url": None if sent_via_smtp else invite_url,
        "expires_at": expires_at.isoformat(),
    }


def resend_user_invitation(db: Session, user_id: int) -> dict[str, Any]:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )
    if user.account_status != "Pending":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invitations can only be resent for Pending accounts",
        )

    result = create_invitation_for_user(db, user)
    db.commit()
    return {
        "message": (
            f"Invitation email sent to {user.email}"
            if result["sent_via_smtp"]
            else f"Invitation link generated for {user.email} (SMTP not configured)"
        ),
        **result,
    }


def accept_user_invitation(db: Session, token: str, new_password: str) -> dict[str, str]:
    token_hash = hashlib.sha256(token.strip().encode("utf-8")).hexdigest()
    now = datetime.now(timezone.utc)

    invite = db.scalar(
        select(UserInvitation).where(UserInvitation.token_hash == token_hash)
    )
    if invite is None or invite.accepted_at is not None or invite.expires_at < now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired invitation link",
        )

    user = db.get(User, invite.user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invited user account not found",
        )

    user.hashed_password = hash_password(new_password)
    user.account_status = "Active"
    user.is_active = True
    user.updated_at = now
    invite.accepted_at = now

    try:
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        raise

    return {"message": "Account activated successfully. You can now sign in."}


def serialize_user_full(user: User) -> dict[str, Any]:
    return {
        "id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "role_id": user.role_id,
        "role": user.role.name,
        "is_active": user.is_active,
        "account_status": user.account_status,
        "created_at": user.created_at,
        "updated_at": user.updated_at,
        "last_login_at": user.last_login_at,
    }


def get_user_detail(db: Session, user_id: int) -> dict[str, Any]:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    teams_rows = db.execute(
        select(Team.id, Team.name)
        .join(TeamMember, TeamMember.team_id == Team.id)
        .where(
            TeamMember.user_id == user.id,
            TeamMember.left_at.is_(None),
        )
        .order_by(Team.name)
    ).all()

    projects_rows = db.execute(
        select(Project.id, Project.name, Project.key)
        .join(ProjectMember, ProjectMember.project_id == Project.id)
        .where(
            ProjectMember.user_id == user.id,
            ProjectMember.left_at.is_(None),
        )
        .order_by(Project.name)
    ).all()

    managed_rows = db.execute(
        select(Project.id, Project.name, Project.key)
        .where(Project.project_manager_id == user.id)
        .order_by(Project.name)
    ).all()

    seen_project_ids: set[int] = set()
    projects: list[dict[str, Any]] = []
    for row in [*managed_rows, *projects_rows]:
        if row.id not in seen_project_ids:
            seen_project_ids.add(row.id)
            projects.append({"id": row.id, "name": row.name, "key": row.key})

    return {
        **serialize_user_full(user),
        "teams": [{"id": r.id, "name": r.name} for r in teams_rows],
        "projects": projects,
    }


def update_user_admin(
    db: Session,
    user_id: int,
    user_data: UserUpdate,
    current_user: User,
) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    if user_data.full_name is not None:
        user.full_name = user_data.full_name.strip()

    if user_data.email is not None:
        normalized_email = str(user_data.email).strip().lower()
        existing = db.scalar(
            select(User).where(
                User.email == normalized_email,
                User.id != user.id,
            )
        )
        if existing is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Email is already registered to another user",
            )
        user.email = normalized_email

    if user_data.role is not None:
        role = db.scalar(select(Role).where(Role.name == user_data.role))
        if role is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Selected role was not found",
            )
        if user.id == current_user.id and role.name != "Admin":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="You cannot remove your own Admin role",
            )
        user.role_id = role.id

    if user_data.account_status is not None:
        if user.id == current_user.id and user_data.account_status != "Active":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="You cannot deactivate your own account",
            )
        user.account_status = user_data.account_status
        user.is_active = user_data.account_status == "Active"

    user.updated_at = datetime.now(timezone.utc)

    try:
        db.commit()
        db.refresh(user)
    except SQLAlchemyError:
        db.rollback()
        raise

    return user


def _normalize_header(val: Any) -> str:
    return str(val or "").strip().lower()


def preview_users_excel(db: Session, file_bytes: bytes) -> dict[str, Any]:
    """Parse an .xlsx file via openpyxl and return CREATE/UPDATE/UNCHANGED/ERROR preview without DB writes."""
    try:
        wb = load_workbook(io.BytesIO(file_bytes), data_only=True)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid Excel file. Please upload a valid .xlsx workbook.",
        )

    ws = wb.active
    rows_iter = list(ws.iter_rows(values_only=True))
    if not rows_iter:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded Excel sheet is empty.",
        )

    headers = [_normalize_header(h) for h in rows_iter[0]]
    col_map: dict[str, int] = {}
    aliases = {
        "user id": "id",
        "id": "id",
        "full name": "full_name",
        "name": "full_name",
        "email": "email",
        "role": "role",
        "account status": "account_status",
        "status": "account_status",
    }
    for idx, h in enumerate(headers):
        if h in aliases and aliases[h] not in col_map:
            col_map[aliases[h]] = idx

    missing_cols = [c for c in ("full_name", "email", "role") if c not in col_map]
    if missing_cols:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Missing required column(s): {', '.join(missing_cols)}",
        )

    existing_users = db.scalars(select(User)).all()
    users_by_id = {u.id: u for u in existing_users}
    users_by_email = {u.email.lower(): u for u in existing_users}

    seen_emails_in_file: dict[str, int] = {}
    preview_rows: list[dict[str, Any]] = []
    counts = {"create": 0, "update": 0, "unchanged": 0, "error": 0}

    for row_num, raw_row in enumerate(rows_iter[1:], start=2):
        # Skip completely blank rows
        if all(cell is None or str(cell).strip() == "" for cell in raw_row):
            continue

        def get_cell(key: str) -> str:
            idx = col_map.get(key)
            if idx is None or idx >= len(raw_row) or raw_row[idx] is None:
                return ""
            return str(raw_row[idx]).strip()

        raw_id = get_cell("id")
        full_name = get_cell("full_name")
        email = get_cell("email").lower()
        role = get_cell("role")
        raw_status = get_cell("account_status")

        errors: list[str] = []
        parsed_id: int | None = None

        if raw_id:
            try:
                parsed_id = int(float(raw_id))
            except ValueError:
                errors.append(f"Invalid User ID '{raw_id}'")

        if not full_name or len(full_name) < 2:
            errors.append("Full Name must be at least 2 characters")

        if not email or not EMAIL_REGEX.match(email):
            errors.append("Invalid or missing Email")

        if role not in VALID_ROLES:
            errors.append(
                f"Invalid Role '{role}'. Must be one of: {', '.join(sorted(VALID_ROLES))}"
            )

        account_status = raw_status if raw_status else ("Pending" if parsed_id is None else "")
        if account_status and account_status not in VALID_STATUSES:
            errors.append(
                f"Invalid Account Status '{account_status}'. Must be Active, Inactive, or Pending"
            )

        if email:
            if email in seen_emails_in_file:
                errors.append(
                    f"Duplicate email in uploaded file (matches row {seen_emails_in_file[email]})"
                )
            else:
                seen_emails_in_file[email] = row_num

        action = "error"
        changes: list[str] = []

        if not errors:
            if parsed_id is not None:
                existing = users_by_id.get(parsed_id)
                if existing is None:
                    errors.append(f"User ID {parsed_id} does not exist in database")
                else:
                    email_owner = users_by_email.get(email)
                    if email_owner is not None and email_owner.id != existing.id:
                        errors.append(
                            f"Email '{email}' is already used by User ID {email_owner.id}"
                        )
                    else:
                        final_status = account_status or existing.account_status
                        if existing.full_name != full_name:
                            changes.append(f"Name: {existing.full_name} → {full_name}")
                        if existing.email.lower() != email:
                            changes.append(f"Email: {existing.email} → {email}")
                        if existing.role.name != role:
                            changes.append(f"Role: {existing.role.name} → {role}")
                        if existing.account_status != final_status:
                            changes.append(
                                f"Status: {existing.account_status} → {final_status}"
                            )
                        account_status = final_status
                        action = "update" if changes else "unchanged"
            else:
                if email in users_by_email:
                    errors.append(
                        f"Email '{email}' already exists (User ID {users_by_email[email].id}). Include User ID to update."
                    )
                else:
                    account_status = account_status or "Pending"
                    action = "create"

        if errors:
            action = "error"

        counts[action] += 1
        preview_rows.append(
            {
                "row_number": row_num,
                "user_id": parsed_id,
                "full_name": full_name,
                "email": email,
                "role": role,
                "account_status": account_status or "Pending",
                "action": action,
                "changes": changes,
                "errors": errors,
            }
        )

    return {
        "total_rows": len(preview_rows),
        "summary": counts,
        "rows": preview_rows,
    }


def confirm_users_import(
    db: Session,
    rows: list[dict[str, Any]],
    current_user: User,
    send_invites: bool = True,
) -> dict[str, Any]:
    """Apply confirmed CREATE/UPDATE rows inside a single PostgreSQL transaction."""
    roles_by_name = {r.name: r for r in db.scalars(select(Role)).all()}
    now = datetime.now(timezone.utc)

    created_count = 0
    updated_count = 0
    skipped_count = 0
    errors: list[dict[str, Any]] = []
    invite_links: list[dict[str, str]] = []

    try:
        for item in rows:
            action = item.get("action")
            if action not in {"create", "update"}:
                skipped_count += 1
                continue

            row_num = item.get("row_number")
            user_id = item.get("user_id")
            full_name = str(item.get("full_name", "")).strip()
            email = str(item.get("email", "")).strip().lower()
            role_name = str(item.get("role", "")).strip()
            account_status = str(item.get("account_status", "Pending")).strip()

            role = roles_by_name.get(role_name)
            if role is None:
                errors.append(
                    {"row_number": row_num, "email": email, "reason": f"Invalid role '{role_name}'"}
                )
                continue

            if action == "update":
                if user_id is None:
                    errors.append(
                        {"row_number": row_num, "email": email, "reason": "Missing User ID for update"}
                    )
                    continue
                user = db.get(User, int(user_id))
                if user is None:
                    errors.append(
                        {"row_number": row_num, "email": email, "reason": f"User ID {user_id} not found"}
                    )
                    continue

                if user.id == current_user.id and role.name != "Admin":
                    errors.append(
                        {"row_number": row_num, "email": email, "reason": "Cannot remove your own Admin role"}
                    )
                    continue
                if user.id == current_user.id and account_status != "Active":
                    errors.append(
                        {"row_number": row_num, "email": email, "reason": "Cannot deactivate your own account"}
                    )
                    continue

                conflict = db.scalar(
                    select(User).where(User.email == email, User.id != user.id)
                )
                if conflict is not None:
                    errors.append(
                        {"row_number": row_num, "email": email, "reason": "Email already belongs to another user"}
                    )
                    continue

                user.full_name = full_name
                user.email = email
                user.role_id = role.id
                user.account_status = account_status
                user.is_active = account_status == "Active"
                user.updated_at = now
                updated_count += 1

            elif action == "create":
                existing = db.scalar(select(User).where(User.email == email))
                if existing is not None:
                    errors.append(
                        {"row_number": row_num, "email": email, "reason": "Email already exists"}
                    )
                    continue

                # Auto-generate random unusable password; invited user sets their own
                temp_secret = secrets.token_urlsafe(32)
                new_user = User(
                    full_name=full_name,
                    email=email,
                    hashed_password=hash_password(temp_secret),
                    role_id=role.id,
                    is_active=False,
                    account_status="Pending",
                    updated_at=now,
                )
                db.add(new_user)
                db.flush()

                if send_invites:
                    inv = create_invitation_for_user(db, new_user)
                    if inv["invite_url"]:
                        invite_links.append(
                            {"email": new_user.email, "invite_url": inv["invite_url"]}
                        )

                created_count += 1

        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Database error while importing users. All changes were rolled back.",
        ) from exc

    return {
        "created_count": created_count,
        "updated_count": updated_count,
        "skipped_count": skipped_count,
        "errors": errors,
        "dev_invite_links": invite_links,
    }


def export_users_excel(db: Session) -> bytes:
    """Generate a fresh .xlsx workbook with latest saved user records (no secrets)."""
    users = db.scalars(select(User).order_by(User.id)).all()

    wb = Workbook()
    ws = wb.active
    ws.title = "Users"

    header_fill = PatternFill(start_color="14532D", end_color="14532D", fill_type="solid")
    header_font = Font(color="FFFFFF", bold=True)

    ws.append(EXPORT_HEADERS)
    for col_idx in range(1, len(EXPORT_HEADERS) + 1):
        cell = ws.cell(row=1, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font

    def fmt_dt(dt: datetime | None) -> str:
        return dt.isoformat(sep=" ", timespec="seconds") if dt else ""

    for user in users:
        ws.append(
            [
                user.id,
                user.full_name,
                user.email,
                user.role.name,
                user.account_status,
                fmt_dt(user.created_at),
                fmt_dt(user.updated_at),
                fmt_dt(user.last_login_at),
            ]
        )

    column_widths = [10, 26, 32, 18, 16, 26, 26, 26]
    for idx, width in enumerate(column_widths, start=1):
        ws.column_dimensions[ws.cell(row=1, column=idx).column_letter].width = width

    buffer = io.BytesIO()
    wb.save(buffer)
    buffer.seek(0)
    return buffer.getvalue()
