"""ajout_colonne_age

Revision ID: 119525fa44b4
Revises: 99096a1ec18f
Create Date: 2026-08-25 01:05:09.821117

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '119525fa44b4'
down_revision: Union[str, Sequence[str], None] = '99096a1ec18f'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('users', sa.Column('age', sa.Integer(), nullable=False))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('users', 'age')
