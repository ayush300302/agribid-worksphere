
"""add left_at to team members

Revision ID: 912a03c1220b
Revises: 28e42ed04d8f
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '912a03c1220b'
down_revision: Union[str, Sequence[str], None] = '28e42ed04d8f'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'team_members',
        sa.Column(
            'left_at',
            sa.DateTime(timezone=True),
            nullable=True,
        ),
    )


def downgrade() -> None:
    op.drop_column('team_members', 'left_at')
