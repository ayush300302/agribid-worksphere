
from datetime import date, datetime

from sqlalchemy import (
    String,
    Text,
    ForeignKey,
    Date,
    DateTime,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class Project(Base):
    __tablename__ = "projects"

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True,
    )

    name: Mapped[str] = mapped_column(
        String(150),
        nullable=False,
    )

    key: Mapped[str] = mapped_column(
        String(20),
        unique=True,
        index=True,
        nullable=False,
    )

    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    icon: Mapped[str | None] = mapped_column(
        String(500),
        nullable=True,
    )

    project_manager_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        nullable=False,
    )

    team_id: Mapped[int] = mapped_column(
        ForeignKey("teams.id"),
        nullable=False,
    )

    start_date: Mapped[date | None] = mapped_column(
        Date,
        nullable=True,
    )

    end_date: Mapped[date | None] = mapped_column(
        Date,
        nullable=True,
    )

    status: Mapped[str] = mapped_column(
        String(30),
        default="Planning",
        nullable=False,
    )

    visibility: Mapped[str | None] = mapped_column(
        String(30),
        nullable=True,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    manager = relationship(
        "User",
        foreign_keys=[project_manager_id],
        back_populates="managed_projects",
    )

    team = relationship(
        "Team",
        back_populates="projects",
    )

    members = relationship(
        "ProjectMember",
        back_populates="project",
    )

    tickets = relationship(
        "Ticket",
        back_populates="project",
    )

    attachments = relationship(
        "ProjectAttachment",
        back_populates="project",
        cascade="all, delete-orphan",
    )

    sprints = relationship(
        "Sprint",
        back_populates="project",
        cascade="all, delete-orphan",
    )

    @property
    def project_manager_name(self) -> str | None:
        return self.manager.full_name if self.manager else None

    @property
    def team_name(self) -> str | None:
        return self.team.name if self.team else None

    @property
    def can_create_tickets(self) -> bool:
        value = getattr(self, "_can_create_tickets", None)
        return True if value is None else bool(value)
