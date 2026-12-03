"""Add editorial photo placements and correct the fashion project."""

import sqlalchemy as sa

from alembic import op

revision = "7eb1e80626ba"
down_revision = "c7850e78b70a"
branch_labels = None
depends_on = None

FASHION_SLUG = "fashion-collection-platform"
SUMMARY = "An independent full-stack web application developed to explore digital fashion presentation and dynamic collection management."
SCOPE = "The application features a public-facing fashion collection showcase and a separate administrative interface that allows new collection photographs and content to be uploaded and managed."
APPROACH = "The project demonstrates my understanding of full-stack development, content management, image handling and differentiated administrative and public interfaces."


def upgrade():
    for field in ("biography_photo_id", "contact_photo_id"):
        op.add_column("profile", sa.Column(field, sa.Uuid(), nullable=True))
        op.create_index(f"ix_profile_{field}", "profile", [field])
        op.create_foreign_key(
            f"profile_{field}_fkey", "profile", "media", [field], ["id"]
        )
    op.add_column("projects", sa.Column("live_url", sa.String(2083), nullable=True))
    db = op.get_bind()
    db.execute(
        sa.text(
            """UPDATE projects SET type = 'personal', client_id = NULL, summary = :summary,
        scope = :scope, approach = :approach WHERE slug = :slug"""
        ),
        {
            "summary": SUMMARY,
            "scope": SCOPE,
            "approach": APPROACH,
            "slug": FASHION_SLUG,
        },
    )
    db.execute(
        sa.text(
            """UPDATE experience SET client_id = NULL, role = 'Independent project', description = :summary
        WHERE project_id IN (SELECT id FROM projects WHERE slug = :slug)"""
        ),
        {"summary": SUMMARY, "slug": FASHION_SLUG},
    )
    db.execute(
        sa.text(
            """UPDATE projects SET status = :status WHERE slug = 'web-vulnerability-scanner' AND status IS NULL"""
        ),
        {"status": "Working version — ongoing development"},
    )


def downgrade():
    # The corrected ownership classification is retained across schema rollbacks.
    op.drop_column("projects", "live_url")
    for field in ("contact_photo_id", "biography_photo_id"):
        op.drop_constraint(f"profile_{field}_fkey", "profile", type_="foreignkey")
        op.drop_index(f"ix_profile_{field}", table_name="profile")
        op.drop_column("profile", field)
