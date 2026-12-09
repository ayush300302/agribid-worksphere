
"""add ticket completion tracking

Revision ID: 4c595aef224e
Revises: 77ba2e134c8a
Create Date: 2026-12-09 14:27:38.530201

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "4c595aef224e"
down_revision: Union[str, Sequence[str], None] = "77ba2e134c8a"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""

    op.add_column(
        "tickets",
        sa.Column(
            "completed_at",
            sa.DateTime(timezone=True),
            nullable=True,
        ),
    )

    op.add_column(
        "tickets",
        sa.Column(
            "completed_by_id",
            sa.Integer(),
            nullable=True,
        ),
    )

    op.create_foreign_key(
        "fk_tickets_completed_by_id_users",
        "tickets",
        "users",
        ["completed_by_id"],
        ["id"],
    )


def downgrade() -> None:
    """Downgrade schema."""

    op.drop_constraint(
        "fk_tickets_completed_by_id_users",
        "tickets",
        type_="foreignkey",
    )

    op.drop_column("tickets", "completed_by_id")
    op.drop_column("tickets", "completed_at")
