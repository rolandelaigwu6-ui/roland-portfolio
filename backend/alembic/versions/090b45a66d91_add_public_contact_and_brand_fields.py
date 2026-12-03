"""Add public contact fields and an optional brand placement."""

import sqlalchemy as sa

from alembic import op

revision = "090b45a66d91"
down_revision = "54e631dba01a"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("profile", sa.Column("public_email", sa.String(254), nullable=True))
    op.add_column("profile", sa.Column("public_phone", sa.String(48), nullable=True))
    op.add_column("settings", sa.Column("brand_asset_id", sa.Uuid(), nullable=True))
    op.create_index("ix_settings_brand_asset_id", "settings", ["brand_asset_id"])
    op.create_foreign_key(
        "settings_brand_asset_id_fkey", "settings", "media", ["brand_asset_id"], ["id"]
    )


def downgrade():
    op.drop_constraint("settings_brand_asset_id_fkey", "settings", type_="foreignkey")
    op.drop_index("ix_settings_brand_asset_id", table_name="settings")
    op.drop_column("settings", "brand_asset_id")
    op.drop_column("profile", "public_phone")
    op.drop_column("profile", "public_email")
