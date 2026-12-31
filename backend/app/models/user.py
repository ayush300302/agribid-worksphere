from datetime import datetime

from sqlalchemy import (
    String,
    Boolean,
    DateTime,
    ForeignKey,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True,
    )

    full_name: Mapped[str] = mapped_column(
        String(150),
        nullable=False,
    )

    email: Mapped[str] = mapped_column(
        String(255),
        unique=True,
        index=True,
        nullable=False,
    )

    hashed_password: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )

    role_id: Mapped[int] = mapped_column(
        ForeignKey("roles.id"),
        nullable=False,
    )

    is_active: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        nullable=False,
    )

    account_status: Mapped[str] = mapped_column(
        String(20),
        default="Active",
        server_default="Active",
        nullable=False,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    last_login_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    # Role relationship
    role = relationship(
        "Role",
        back_populates="users",
    )

    # Project relationships
    managed_projects = relationship(
        "Project",
        back_populates="manager",
    )

    project_memberships = relationship(
        "ProjectMember",
        back_populates="user",
    )

    # Ticket relationships
    reported_tickets = relationship(
        "Ticket",
        foreign_keys="Ticket.reporter_id",
        back_populates="reporter",
    )

    assigned_tickets = relationship(
        "Ticket",
        foreign_keys="Ticket.assignee_id",
        back_populates="assignee",
    )

    testing_tickets = relationship(
        "Ticket",
        foreign_keys="Ticket.tester_id",
        back_populates="tester",
    )

    completed_tickets = relationship(
        "Ticket",
        foreign_keys="Ticket.completed_by_id",
        back_populates="completed_by",
    )

    # Ticket status history
    ticket_status_changes = relationship(
        "TicketStatusHistory",
        back_populates="changed_by",
    )

    # Ticket assignment history
    ticket_assignment_changes = relationship(
        "TicketAssignmentHistory",
        foreign_keys="TicketAssignmentHistory.changed_by_id",
        back_populates="changed_by",
    )

    previous_ticket_assignments = relationship(
        "TicketAssignmentHistory",
        foreign_keys="TicketAssignmentHistory.old_assignee_id",
        back_populates="old_assignee",
    )

    new_ticket_assignments = relationship(
        "TicketAssignmentHistory",
        foreign_keys="TicketAssignmentHistory.new_assignee_id",
        back_populates="new_assignee",
    )

    previous_tester_assignments = relationship(
        "TicketAssignmentHistory",
        foreign_keys="TicketAssignmentHistory.old_tester_id",
        back_populates="old_tester",
    )

    new_tester_assignments = relationship(
        "TicketAssignmentHistory",
        foreign_keys="TicketAssignmentHistory.new_tester_id",
        back_populates="new_tester",
    )

    # Ticket activity history
    ticket_activities = relationship(
        "TicketActivity",
        back_populates="user",
    )

    # Ticket comments
    ticket_comments = relationship(
        "TicketComment",
        back_populates="user",
    )

    # Comment mentions
    comment_mentions = relationship(
        "TicketCommentMention",
        back_populates="mentioned_user",
    )

    # Ticket attachments
    uploaded_attachments = relationship(
        "TicketAttachment",
        foreign_keys="TicketAttachment.uploaded_by_id",
        back_populates="uploaded_by",
    )

    # Project attachments
    uploaded_project_attachments = relationship(
        "ProjectAttachment",
        foreign_keys="ProjectAttachment.uploaded_by_id",
        back_populates="uploaded_by",
    )