"""initial migration - create all tables

Revision ID: 0001_initial
Revises: 
Create Date: 2025-01-01 00:00:00
"""
from alembic import op
import sqlalchemy as sa

revision     = '0001_initial'
down_revision = None
branch_labels = None
depends_on    = None


def upgrade() -> None:
    # ── user ─────────────────────────────────────────────────────────────────
    op.create_table(
        'user',
        sa.Column('id',          sa.Integer(),     primary_key=True, index=True),
        sa.Column('username',    sa.String(255),   nullable=False, unique=True),
        sa.Column('email',       sa.String(150),   nullable=False, unique=True),
        sa.Column('phonenumber', sa.String(20),    nullable=True),
        sa.Column('password',    sa.String(255),   nullable=False),
        sa.Column('role',        sa.String(50),    nullable=False, server_default='customer'),
        sa.Column('status',      sa.Boolean(),     nullable=False, server_default='1'),
        sa.Column('created_at',  sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at',  sa.DateTime(timezone=True), nullable=True),
        sa.Column('deleted_at',  sa.DateTime(timezone=True), nullable=True),
    )

    # ── address ───────────────────────────────────────────────────────────────
    op.create_table(
        'address',
        sa.Column('id',         sa.Integer(),   primary_key=True, index=True),
        sa.Column('user_id',    sa.Integer(),   sa.ForeignKey('user.id', ondelete='CASCADE'), nullable=False),
        sa.Column('label',      sa.String(50),  nullable=False, server_default='home'),
        sa.Column('street',     sa.String(255), nullable=False),
        sa.Column('city',       sa.String(100), nullable=False),
        sa.Column('state',      sa.String(100), nullable=False),
        sa.Column('zip_code',   sa.String(20),  nullable=False),
        sa.Column('country',    sa.String(100), nullable=False, server_default='India'),
        sa.Column('is_default', sa.Boolean(),   nullable=False, server_default='0'),
        sa.Column('status',     sa.Boolean(),   nullable=False, server_default='1'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('deleted_at', sa.DateTime(timezone=True), nullable=True),
    )

    # ── product ───────────────────────────────────────────────────────────────
    op.create_table(
        'product',
        sa.Column('id',           sa.Integer(),   primary_key=True, index=True),
        sa.Column('product_name', sa.String(150), nullable=False, unique=True),
        sa.Column('price',        sa.Float(),     nullable=False),
        sa.Column('description',  sa.Text(),      nullable=True),
        sa.Column('quantity',     sa.Integer(),   nullable=False, server_default='0'),
        sa.Column('status',       sa.Boolean(),   nullable=False, server_default='1'),
        sa.Column('created_at',   sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at',   sa.DateTime(timezone=True), nullable=True),
        sa.Column('deleted_at',   sa.DateTime(timezone=True), nullable=True),
    )

    # ── product_category ──────────────────────────────────────────────────────
    op.create_table(
        'product_category',
        sa.Column('id',            sa.Integer(),   primary_key=True, index=True),
        sa.Column('category_name', sa.String(150), nullable=False, unique=True),
        sa.Column('product_id',    sa.Integer(),   sa.ForeignKey('product.id', ondelete='CASCADE'), nullable=True),
        sa.Column('status',        sa.Boolean(),   nullable=False, server_default='1'),
        sa.Column('created_at',    sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at',    sa.DateTime(timezone=True), nullable=True),
        sa.Column('deleted_at',    sa.DateTime(timezone=True), nullable=True),
    )

    # ── product_image ─────────────────────────────────────────────────────────
    op.create_table(
        'product_image',
        sa.Column('id',         sa.Integer(),   primary_key=True, index=True),
        sa.Column('product_id', sa.Integer(),   sa.ForeignKey('product.id', ondelete='CASCADE'), nullable=False),
        sa.Column('image_url',  sa.String(500), nullable=False),
        sa.Column('status',     sa.Boolean(),   nullable=False, server_default='1'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('deleted_at', sa.DateTime(timezone=True), nullable=True),
    )

    # ── cart ──────────────────────────────────────────────────────────────────
    op.create_table(
        'cart',
        sa.Column('id',         sa.Integer(), primary_key=True, index=True),
        sa.Column('user_id',    sa.Integer(), sa.ForeignKey('user.id',    ondelete='CASCADE'), nullable=False),
        sa.Column('product_id', sa.Integer(), sa.ForeignKey('product.id', ondelete='CASCADE'), nullable=False),
        sa.Column('quantity',   sa.Integer(), nullable=False, server_default='1'),
        sa.Column('status',     sa.Boolean(), nullable=False, server_default='1'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('deleted_at', sa.DateTime(timezone=True), nullable=True),
    )

    # ── order_history ─────────────────────────────────────────────────────────
    op.create_table(
        'order_history',
        sa.Column('id',           sa.Integer(),   primary_key=True, index=True),
        sa.Column('user_id',      sa.Integer(),   sa.ForeignKey('user.id',    ondelete='CASCADE'),  nullable=False),
        sa.Column('address_id',   sa.Integer(),   sa.ForeignKey('address.id', ondelete='SET NULL'), nullable=True),
        sa.Column('amount',       sa.Float(),     nullable=False),
        sa.Column('order_status', sa.String(50),  nullable=False, server_default='pending'),
        sa.Column('status',       sa.Boolean(),   nullable=False, server_default='1'),
        sa.Column('created_at',   sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at',   sa.DateTime(timezone=True), nullable=True),
        sa.Column('deleted_at',   sa.DateTime(timezone=True), nullable=True),
    )

    # ── order_item ────────────────────────────────────────────────────────────
    op.create_table(
        'order_item',
        sa.Column('id',         sa.Integer(), primary_key=True, index=True),
        sa.Column('order_id',   sa.Integer(), sa.ForeignKey('order_history.id', ondelete='CASCADE'), nullable=False),
        sa.Column('product_id', sa.Integer(), sa.ForeignKey('product.id',       ondelete='CASCADE'), nullable=False),
        sa.Column('quantity',   sa.Integer(), nullable=False),
        sa.Column('unit_price', sa.Float(),   nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )

    # ── payment ───────────────────────────────────────────────────────────────
    op.create_table(
        'payment',
        sa.Column('id',             sa.Integer(),   primary_key=True, index=True),
        sa.Column('order_id',       sa.Integer(),   sa.ForeignKey('order_history.id', ondelete='CASCADE'), nullable=False, unique=True),
        sa.Column('payment_method', sa.String(150), nullable=False),
        sa.Column('amount',         sa.Float(),     nullable=False),
        sa.Column('payment_status', sa.String(50),  nullable=False, server_default='pending'),
        sa.Column('status',         sa.Boolean(),   nullable=False, server_default='1'),
        sa.Column('created_at',     sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at',     sa.DateTime(timezone=True), nullable=True),
        sa.Column('deleted_at',     sa.DateTime(timezone=True), nullable=True),
    )

    # ── tracking ──────────────────────────────────────────────────────────────
    op.create_table(
        'tracking',
        sa.Column('id',              sa.Integer(),   primary_key=True, index=True),
        sa.Column('order_id',        sa.Integer(),   sa.ForeignKey('order_history.id', ondelete='CASCADE'), nullable=False),
        sa.Column('tracking_status', sa.String(100), nullable=False, server_default='processing'),
        sa.Column('location',        sa.String(255), nullable=True),
        sa.Column('notes',           sa.String(255), nullable=True),
        sa.Column('status',          sa.Boolean(),   nullable=False, server_default='1'),
        sa.Column('created_at',      sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at',      sa.DateTime(timezone=True), nullable=True),
        sa.Column('deleted_at',      sa.DateTime(timezone=True), nullable=True),
    )


def downgrade() -> None:
    op.drop_table('tracking')
    op.drop_table('payment')
    op.drop_table('order_item')
    op.drop_table('order_history')
    op.drop_table('cart')
    op.drop_table('product_image')
    op.drop_table('product_category')
    op.drop_table('product')
    op.drop_table('address')
    op.drop_table('user')
