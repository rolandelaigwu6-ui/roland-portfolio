"""Add the editable project roadmap."""

import json

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB

from alembic import op

revision = "54e631dba01a"
down_revision = "819d677c3da2"
branch_labels = None
depends_on = None

APPROVED_SCANNER_GOALS = [
    "Expanded vulnerability detection capabilities",
    "Improved detection accuracy",
    "Reduction of false positives",
    "Improved scanning performance",
    "More structured security reports",
    "Improved architecture and maintainability",
    "Continued testing in authorized environments",
]


def upgrade():
    op.add_column(
        "projects",
        sa.Column(
            "roadmap", JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")
        ),
    )
    op.execute(
        sa.text(
            "UPDATE projects SET roadmap = CAST(:goals AS jsonb) WHERE slug = 'web-vulnerability-scanner'"
        ).bindparams(goals=json.dumps(APPROVED_SCANNER_GOALS))
    )


def downgrade():
    op.drop_column("projects", "roadmap")
