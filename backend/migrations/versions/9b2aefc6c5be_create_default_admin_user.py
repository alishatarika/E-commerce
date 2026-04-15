"""create default admin user

Revision ID: 9b2aefc6c5be
Revises: c67c28875cac
Create Date: 2026-02-27 14:54:08.706012
"""

from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '9b2aefc6c5be'
down_revision: Union[str, None] = 'c67c28875cac'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

def upgrade() -> None:
    op.execute("""
        INSERT INTO user (
            username,
            email,
            phonenumber,
            password,
            role,
            status,
            is_verified,
            created_at
        )
        SELECT
            'Alisha_admin',
            'admin@example.com',
            '9876543210',
            '$argon2id$v=19$m=65536,t=3,p=4$rPXeG6MUYuw9x3gvJSRk7A$tfIhKcequusa2gEFWipXCzqw9oVl/kMugZnfopwJz+E',
            'admin',
            true,
            true,
            NOW()
        WHERE NOT EXISTS (
            SELECT 1 FROM user
            WHERE email = 'admin@example.com'
        );
    """)


def downgrade() -> None:
    op.execute("""
        DELETE FROM user
        WHERE email = 'admin@example.com';
    """)