"""Add explicit homepage feature selection for articles."""

import sqlalchemy as sa

from alembic import op

revision = "3012d15bca61"
down_revision = "090b45a66d91"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "articles",
        sa.Column("featured", sa.Boolean(), server_default=sa.false(), nullable=False),
    )
    op.alter_column("articles", "featured", server_default=None)
    op.create_index(
        "uq_articles_one_featured_published",
        "articles",
        ["featured"],
        unique=True,
        postgresql_where=sa.text("featured AND state = 'published'"),
    )


def downgrade():
    op.drop_index("uq_articles_one_featured_published", table_name="articles")
    op.drop_column("articles", "featured")
