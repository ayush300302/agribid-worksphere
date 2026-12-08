
from datetime import datetime

from sqlalchemy import (
    ForeignKey,
    DateTime,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class TicketCommentMention(Base):
    __tablename__ = "ticket_comment_mentions"

    __table_args__ = (
        UniqueConstraint(
            "comment_id",
            "mentioned_user_id",
            name="uq_ticket_comment_mention",
        ),
    )

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True,
    )

    comment_id: Mapped[int] = mapped_column(
        ForeignKey("ticket_comments.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    mentioned_user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        nullable=False,
        index=True,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    comment = relationship(
        "TicketComment",
        back_populates="mentions",
    )

    mentioned_user = relationship(
        "User",
        back_populates="comment_mentions",
    )

    @property
    def mentioned_user_name(self) -> str:
        return self.mentioned_user.full_name
