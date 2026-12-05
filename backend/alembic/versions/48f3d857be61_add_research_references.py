"""Add owner-managed source links to security research."""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "48f3d857be61"
down_revision = "3012d15bca61"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "research",
        sa.Column(
            "references",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
    )
    op.alter_column("research", "references", server_default=None)


def downgrade():
    op.drop_column("research", "references")
