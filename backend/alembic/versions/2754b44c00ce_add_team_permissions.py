
"""add team permissions

Revision ID: 2754b44c00ce
Revises: 0265bcf909f4
Create Date: 2026-12-07 11:28:39.254241
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "2754b44c00ce"
down_revision: Union[str, Sequence[str], None] = "0265bcf909f4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "team_permissions",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("team_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column(
            "permission",
            sa.String(length=20),
            server_default="view",
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["team_id"], ["teams.id"]),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "team_id",
            "user_id",
            name="uq_team_permission",
        ),
    )

    op.create_index(
        op.f("ix_team_permissions_id"),
        "team_permissions",
        ["id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(
        op.f("ix_team_permissions_id"),
        table_name="team_permissions",
    )

    op.drop_table("team_permissions")
