"""mise_à_jour_de_securite_users_et_posts

Revision ID: 95231b9ce0ae
Revises: 1003db043fa9
Create Date: 2026-09-08 01:53:16.118709

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '95231b9ce0ae'
down_revision: Union[str, Sequence[str], None] = '1003db043fa9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('users', sa.Column('password', sa.String(length=20), nullable=False))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('users', 'password')
