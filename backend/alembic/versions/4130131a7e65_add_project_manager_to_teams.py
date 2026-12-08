
"""add project manager to teams

Revision ID: 4130131a7e65
Revises: 41810982edeb
Create Date: 2026-12-07 16:36:36.834759

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "4130131a7e65"
down_revision: Union[str, Sequence[str], None] = "41810982edeb"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""

    op.add_column(
        "teams",
        sa.Column(
            "project_manager_id",
            sa.Integer(),
            nullable=True,
        ),
    )

    op.create_index(
        "ix_teams_project_manager_id",
        "teams",
        ["project_manager_id"],
        unique=False,
    )

    op.create_foreign_key(
        "fk_teams_project_manager_id_users",
        "teams",
        "users",
        ["project_manager_id"],
        ["id"],
        ondelete="SET NULL",
    )


def downgrade() -> None:
    """Downgrade schema."""

    op.drop_constraint(
        "fk_teams_project_manager_id_users",
        "teams",
        type_="foreignkey",
    )

    op.drop_index(
        "ix_teams_project_manager_id",
        table_name="teams",
    )

    op.drop_column(
        "teams",
        "project_manager_id",
    )
