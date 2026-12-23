"""Google-only authentication; preserve user IDs and relationships."""

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("users", sa.Column("google_sub", sa.String(length=255), nullable=True))
    op.create_index("ux_users_google_sub", "users", ["google_sub"], unique=True)
    # SQLite 3.35+ supports native DROP COLUMN, without recreating child tables.
    for name in (
        "hashed_password",
        "otp_digest",
        "otp_challenge",
        "otp_expires_at",
        "otp_sent_at",
        "otp_attempts",
    ):
        op.drop_column("users", name)
    op.create_table(
        "google_login_challenges",
        sa.Column("nonce_hash", sa.String(64), primary_key=True),
        sa.Column("expires_at", sa.Integer(), nullable=False),
    )
    op.create_index("ix_google_login_challenges_expires_at", "google_login_challenges", ["expires_at"])


def downgrade():
    raise RuntimeError("Legacy credentials cannot be restored. Restore the pre-upgrade backup instead.")
