
from datetime import datetime

from sqlalchemy import (
    ForeignKey,
    DateTime,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class TicketAssignmentHistory(Base):
    __tablename__ = "ticket_assignment_history"

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True,
    )

    ticket_id: Mapped[int] = mapped_column(
        ForeignKey("tickets.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    old_assignee_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id"),
        nullable=True,
    )

    new_assignee_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id"),
        nullable=True,
    )

    old_tester_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id"),
        nullable=True,
    )

    new_tester_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id"),
        nullable=True,
    )

    changed_by_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        nullable=False,
        index=True,
    )

    changed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    # Ticket relationship
    ticket = relationship(
        "Ticket",
        back_populates="assignment_history",
    )

    # Previous and new developer
    old_assignee = relationship(
        "User",
        foreign_keys=[old_assignee_id],
        back_populates="previous_ticket_assignments",
    )

    new_assignee = relationship(
        "User",
        foreign_keys=[new_assignee_id],
        back_populates="new_ticket_assignments",
    )

    # Previous and new tester
    old_tester = relationship(
        "User",
        foreign_keys=[old_tester_id],
        back_populates="previous_tester_assignments",
    )

    new_tester = relationship(
        "User",
        foreign_keys=[new_tester_id],
        back_populates="new_tester_assignments",
    )

    # User who performed the assignment change
    changed_by = relationship(
        "User",
        foreign_keys=[changed_by_id],
        back_populates="ticket_assignment_changes",
    )
