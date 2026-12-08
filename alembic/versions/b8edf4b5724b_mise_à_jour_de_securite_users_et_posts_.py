"""mise_à_jour_de_securite_users_et_posts_correction_mdpss_w/o_size

Revision ID: b8edf4b5724b
Revises: 8dd76f0336eb
Create Date: 2026-09-08 02:26:25.015485

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'b8edf4b5724b'
down_revision: Union[str, Sequence[str], None] = '8dd76f0336eb'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
