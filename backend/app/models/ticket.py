
from datetime import date, datetime

from sqlalchemy import (
    String,
    Text,
    Float,
    Boolean,
    ForeignKey,
    Date,
    DateTime,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class Ticket(Base):
    __tablename__ = "tickets"

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True,
    )

    project_id: Mapped[int] = mapped_column(
        ForeignKey("projects.id"),
        nullable=False,
        index=True,
    )

    title: Mapped[str] = mapped_column(
        String(200),
        nullable=False,
    )

    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    ticket_type: Mapped[str] = mapped_column(
        String(30),
        default="Task",
        nullable=False,
    )

    status: Mapped[str] = mapped_column(
        String(30),
        default="Backlog",
        nullable=False,
    )

    priority: Mapped[str] = mapped_column(
        String(20),
        default="Medium",
        nullable=False,
    )

    reporter_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        nullable=False,
    )

    assignee_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id"),
        nullable=True,
    )

    tester_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id"),
        nullable=True,
    )

    parent_ticket_id: Mapped[int | None] = mapped_column(
        ForeignKey("tickets.id"),
        nullable=True,
    )

    sprint_id: Mapped[int | None] = mapped_column(
        ForeignKey("sprints.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    start_date: Mapped[date | None] = mapped_column(
        Date,
        nullable=True,
    )

    due_date: Mapped[date | None] = mapped_column(
        Date,
        nullable=True,
    )

    estimated_effort: Mapped[float | None] = mapped_column(
        Float,
        nullable=True,
    )

    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    completed_by_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id"),
        nullable=True,
    )

    is_deleted: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        server_default="false",
        nullable=False,
        index=True,
    )

    deleted_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    deleted_by_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id"),
        nullable=True,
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

    # Project relationship
    project = relationship(
        "Project",
        back_populates="tickets",
    )

    # Sprint relationship
    sprint = relationship(
        "Sprint",
        back_populates="tickets",
    )

    # Reporter relationship
    reporter = relationship(
        "User",
        foreign_keys=[reporter_id],
        back_populates="reported_tickets",
    )

    # Developer assignment relationship
    assignee = relationship(
        "User",
        foreign_keys=[assignee_id],
        back_populates="assigned_tickets",
    )

    # Tester assignment relationship
    tester = relationship(
        "User",
        foreign_keys=[tester_id],
        back_populates="testing_tickets",
    )

    # Completion relationship
    completed_by = relationship(
        "User",
        foreign_keys=[completed_by_id],
        back_populates="completed_tickets",
    )

    # Deletion relationship
    deleted_by = relationship(
        "User",
        foreign_keys=[deleted_by_id],
    )

    # Ticket labels
    ticket_labels = relationship(
        "TicketLabel",
        back_populates="ticket",
        cascade="all, delete-orphan",
    )

    # Parent and subtask relationships
    parent_ticket = relationship(
        "Ticket",
        foreign_keys=[parent_ticket_id],
        remote_side=[id],
        back_populates="subtasks",
    )

    subtasks = relationship(
        "Ticket",
        foreign_keys=[parent_ticket_id],
        back_populates="parent_ticket",
    )

    # Ticket comments and replies
    comments = relationship(
        "TicketComment",
        back_populates="ticket",
        cascade="all, delete-orphan",
    )

    # Ticket attachments
    attachments = relationship(
        "TicketAttachment",
        back_populates="ticket",
        cascade="all, delete-orphan",
    )

    # Ticket status history
    status_history = relationship(
        "TicketStatusHistory",
        back_populates="ticket",
        cascade="all, delete-orphan",
        order_by="TicketStatusHistory.changed_at",
    )

    # Ticket assignment history
    assignment_history = relationship(
        "TicketAssignmentHistory",
        back_populates="ticket",
        cascade="all, delete-orphan",
        order_by="TicketAssignmentHistory.changed_at",
    )

    # Ticket activity timeline
    activities = relationship(
        "TicketActivity",
        back_populates="ticket",
        cascade="all, delete-orphan",
        order_by="TicketActivity.created_at",
    )

    @property
    def ticket_key(self) -> str:
        return f"{self.project.key}-{self.id}"

    @property
    def reporter_name(self) -> str | None:
        return self.reporter.full_name if self.reporter else None

    @property
    def assignee_name(self) -> str | None:
        return self.assignee.full_name if self.assignee else None

    @property
    def tester_name(self) -> str | None:
        return self.tester.full_name if self.tester else None

    @property
    def completed_by_name(self) -> str | None:
        return self.completed_by.full_name if self.completed_by else None

    @property
    def sprint_name(self) -> str | None:
        return self.sprint.name if self.sprint else None

    @property
    def labels(self) -> list:
        return [link.label for link in self.ticket_labels if link.label is not None]
