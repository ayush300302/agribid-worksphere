from datetime import datetime

from sqlalchemy import (
    String,
    ForeignKey,
    DateTime,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class Label(Base):
    __tablename__ = "labels"

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True,
    )

    name: Mapped[str] = mapped_column(
        String(50),
        unique=True,
        index=True,
        nullable=False,
    )

    color: Mapped[str | None] = mapped_column(
        String(20),
        nullable=True,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    ticket_links = relationship(
        "TicketLabel",
        back_populates="label",
        cascade="all, delete-orphan",
    )


class TicketLabel(Base):
    __tablename__ = "ticket_labels"

    __table_args__ = (
        UniqueConstraint(
            "ticket_id",
            "label_id",
            name="uq_ticket_label",
        ),
    )

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True,
    )

    ticket_id: Mapped[int] = mapped_column(
        ForeignKey("tickets.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    label_id: Mapped[int] = mapped_column(
        ForeignKey("labels.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    ticket = relationship(
        "Ticket",
        back_populates="ticket_labels",
    )

    label = relationship(
        "Label",
        back_populates="ticket_links",
    )
