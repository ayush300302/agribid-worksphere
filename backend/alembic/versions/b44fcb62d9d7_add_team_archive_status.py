
"""add team archive status

Revision ID: b44fcb62d9d7
Revises: 912a03c1220b
Create Date: 2026-12-03 11:29:35.298896
"""

from alembic import op
import sqlalchemy as sa


# Revision identifiers
revision = "b44fcb62d9d7"
down_revision = "912a03c1220b"
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Add archive status to teams."""

    op.add_column(
        "teams",
        sa.Column(
            "is_archived",
            sa.Boolean(),
            server_default=sa.text("false"),
            nullable=False,
        ),
    )


def downgrade() -> None:
    """Remove archive status and restore original foreign keys."""

    op.drop_column("teams", "is_archived")

    op.drop_constraint(
        op.f("team_members_user_id_fkey"),
        "team_members",
        type_="foreignkey",
    )

    op.drop_constraint(
        op.f("team_members_team_id_fkey"),
        "team_members",
        type_="foreignkey",
    )

    op.create_foreign_key(
        op.f("team_members_user_id_fkey"),
        "team_members",
        "users",
        ["user_id"],
        ["id"],
        ondelete="CASCADE",
    )

    op.create_foreign_key(
        op.f("team_members_team_id_fkey"),
        "team_members",
        "teams",
        ["team_id"],
        ["id"],
        ondelete="CASCADE",
    )
