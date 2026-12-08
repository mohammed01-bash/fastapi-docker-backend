"""mise_à_jour_des_tables_users_et_posts

Revision ID: 1003db043fa9
Revises: 119525fa44b4
Create Date: 2026-08-25 17:34:48.526483

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '1003db043fa9'
down_revision: Union[str, Sequence[str], None] = '119525fa44b4'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.drop_constraint(op.f('posts_author_id_fkey'), 'posts', type_='foreignkey')
    op.create_foreign_key(None, 'posts', 'users', ['author_id'], ['id'], ondelete='CASCADE')


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint(None, 'posts', type_='foreignkey')
    op.create_foreign_key(op.f('posts_author_id_fkey'), 'posts', 'users', ['author_id'], ['id'])
