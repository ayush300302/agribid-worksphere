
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

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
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
        back_populates="uploaded_by",
    )
