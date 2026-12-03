"""Add a second biography photo placement."""

import sqlalchemy as sa

from alembic import op

revision = "219d9f146033"
down_revision = "7eb1e80626ba"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("profile", sa.Column("journey_photo_id", sa.Uuid(), nullable=True))
    op.create_index("ix_profile_journey_photo_id", "profile", ["journey_photo_id"])
    op.create_foreign_key(
        "profile_journey_photo_id_fkey",
        "profile",
        "media",
        ["journey_photo_id"],
        ["id"],
    )


def downgrade():
    op.drop_constraint("profile_journey_photo_id_fkey", "profile", type_="foreignkey")
    op.drop_index("ix_profile_journey_photo_id", table_name="profile")
    op.drop_column("profile", "journey_photo_id")
