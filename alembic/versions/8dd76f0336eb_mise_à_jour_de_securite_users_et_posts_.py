"""mise_à_jour_de_securite_users_et_posts_correction_mdpss

Revision ID: 8dd76f0336eb
Revises: 16e98bccf2cd
Create Date: 2026-09-08 02:24:12.065902

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '8dd76f0336eb'
down_revision: Union[str, Sequence[str], None] = '16e98bccf2cd'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
