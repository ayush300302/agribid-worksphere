
from datetime import datetime

from sqlalchemy import (
    Text,
    Boolean,
    ForeignKey,
    DateTime,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class TicketComment(Base):
    __tablename__ = "ticket_comments"

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True,
    )

    ticket_id: Mapped[int] = mapped_column(
        ForeignKey("tickets.id"),
        nullable=False,
        index=True,
    )

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        nullable=False,
        index=True,
    )

    parent_comment_id: Mapped[int | None] = mapped_column(
        ForeignKey("ticket_comments.id"),
        nullable=True,
        index=True,
    )

    content: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )

    is_edited: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        server_default="false",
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

    ticket = relationship(
        "Ticket",
        back_populates="comments",
    )

    user = relationship(
        "User",
        back_populates="ticket_comments",
    )

    parent_comment = relationship(
        "TicketComment",
        foreign_keys=[parent_comment_id],
        remote_side=[id],
        back_populates="replies",
    )

    replies = relationship(
        "TicketComment",
        foreign_keys=[parent_comment_id],
        back_populates="parent_comment",
        cascade="all, delete-orphan",
    )

    mentions = relationship(
        "TicketCommentMention",
        back_populates="comment",
        cascade="all, delete-orphan",
    )

    @property
    def author_name(self) -> str | None:
        return self.user.full_name if self.user else None

    @property
    def author_email(self) -> str | None:
        return self.user.email if self.user else None
