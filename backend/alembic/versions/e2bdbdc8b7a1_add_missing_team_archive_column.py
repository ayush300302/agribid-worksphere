"""add missing team archive column

Revision ID: e2bdbdc8b7a1
Revises: b44fcb62d9d7
Create Date: 2026-12-03
"""

from alembic import op
import sqlalchemy as sa


# Revision identifiers
revision = "e2bdbdc8b7a1"
down_revision = "b44fcb62d9d7"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "teams",
        sa.Column(
            "is_archived",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
    )


def downgrade() -> None:
    op.drop_column("teams", "is_archived")