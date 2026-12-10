
from datetime import datetime

from sqlalchemy import (
    String,
    Text,
    ForeignKey,
    DateTime,
    Boolean,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class Team(Base):
    __tablename__ = "teams"

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True,
    )

    name: Mapped[str] = mapped_column(
        String(100),
        unique=True,
        nullable=False,
    )

    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    team_lead_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )

    project_manager_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    is_archived: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        server_default="false",
        nullable=False,
    )

    members = relationship(
        "TeamMember",
        back_populates="team",
    )

    team_lead = relationship(
        "User",
        foreign_keys=[team_lead_id],
    )

    project_manager = relationship(
        "User",
        foreign_keys=[project_manager_id],
    )

    projects = relationship(
        "Project",
        back_populates="team",
    )

    @property
    def project_manager_name(self) -> str | None:
        return self.project_manager.full_name if self.project_manager else None

    @property
    def team_lead_name(self) -> str | None:
        return self.team_lead.full_name if self.team_lead else None
