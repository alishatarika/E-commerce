"""change category relation to one-to-many

Revision ID: 6a1a3e02ca5f
Revises: 9f6a7d491136
Create Date: 2026-02-27 09:32:58.341552

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import mysql

# revision identifiers, used by Alembic.
revision: str = '6a1a3e02ca5f'
down_revision: Union[str, None] = '9f6a7d491136'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # IMPORTANT:
    # category_id column already exists in product table
    # So we DO NOT add it again

    # 1. Create default category if not exists
    op.execute("""
        INSERT INTO product_category (category_name, status, created_at)
        SELECT 'Default', 1, NOW()
        WHERE NOT EXISTS (
            SELECT 1 FROM product_category WHERE category_name = 'Default'
        )
    """)

    # 2. Assign default category to old products (if null)
    op.execute("""
        UPDATE product
        SET category_id = (
            SELECT id FROM product_category
            WHERE category_name = 'Default'
            LIMIT 1
        )
        WHERE category_id IS NULL
    """)

    # 3. Add foreign key constraint (main relation: one category → many products)
    op.create_foreign_key(
        'fk_product_category',
        'product',
        'product_category',
        ['category_id'],
        ['id'],
        ondelete='CASCADE'
    )

    # 4. Make category_id NOT NULL (enforce relation)
    op.alter_column('product', 'category_id', nullable=False)

    # 5. Remove old wrong column from product_category table
    op.drop_constraint(
        op.f('product_category_ibfk_1'),
        'product_category',
        type_='foreignkey'
    )
    op.drop_column('product_category', 'product_id')

def downgrade() -> None:
    op.add_column('product_category', sa.Column('product_id', sa.Integer(), nullable=True))
    op.create_foreign_key(
        op.f('product_category_ibfk_1'),
        'product_category',
        'product',
        ['product_id'],
        ['id'],
        ondelete='CASCADE'
    )
    op.drop_constraint('fk_product_category', 'product', type_='foreignkey')
    op.drop_column('product', 'category_id')