"""mise_à_jour_de_securite_users_et_posts_correction_mdpss_length

Revision ID: 16e98bccf2cd
Revises: 95231b9ce0ae
Create Date: 2026-09-08 02:18:28.851488

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '16e98bccf2cd'
down_revision: Union[str, Sequence[str], None] = '95231b9ce0ae'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.alter_column('users', 'password',
               existing_type=sa.VARCHAR(length=20),
               type_=sa.String(length=255),
               existing_nullable=False)


def downgrade() -> None:
    """Downgrade schema."""
    op.alter_column('users', 'password',
               existing_type=sa.String(length=255),
               type_=sa.VARCHAR(length=20),
               existing_nullable=False)
