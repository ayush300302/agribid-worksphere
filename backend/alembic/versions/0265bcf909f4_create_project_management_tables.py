
"""create project management tables

Revision ID: 0265bcf909f4
Revises: e2bdbdc8b7a1
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0265bcf909f4"
down_revision: Union[str, Sequence[str], None] = "e2bdbdc8b7a1"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "projects",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(length=150), nullable=False),
        sa.Column("key", sa.String(length=20), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("icon", sa.String(length=500), nullable=True),
        sa.Column("project_manager_id", sa.Integer(), nullable=False),
        sa.Column("team_id", sa.Integer(), nullable=False),
        sa.Column("start_date", sa.Date(), nullable=True),
        sa.Column("end_date", sa.Date(), nullable=True),
        sa.Column("status", sa.String(length=30), nullable=False),
        sa.Column("visibility", sa.String(length=30), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["project_manager_id"], ["users.id"]
        ),
        sa.ForeignKeyConstraint(
            ["team_id"], ["teams.id"]
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("key"),
    )

    op.create_index(
        "ix_projects_id", "projects", ["id"], unique=False
    )
    op.create_index(
        "ix_projects_key", "projects", ["key"], unique=True
    )

    op.create_table(
        "project_members",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("project_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column(
            "joined_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("left_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"]),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "project_id",
            "user_id",
            name="uq_project_member",
        ),
    )

    op.create_index(
        "ix_project_members_id",
        "project_members",
        ["id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(
        "ix_project_members_id",
        table_name="project_members",
    )
    op.drop_table("project_members")

    op.drop_index("ix_projects_key", table_name="projects")
    op.drop_index("ix_projects_id", table_name="projects")
    op.drop_table("projects")
