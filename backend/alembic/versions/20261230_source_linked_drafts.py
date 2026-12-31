"""Link generated drafts to their source transcript for retry safety."""

from alembic import op
import sqlalchemy as sa

revision = "20261230_source_linked_drafts"
down_revision = "0605ceeaefa6"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("clinical_notes", sa.Column("source_transcript_id", sa.Integer(), nullable=True))
    op.create_index("ix_clinical_notes_source_transcript_id", "clinical_notes", ["source_transcript_id"], unique=False)
    op.create_foreign_key("fk_clinical_notes_source_transcript_id", "clinical_notes", "transcripts", ["source_transcript_id"], ["id"], ondelete="SET NULL")
    op.add_column("prescriptions", sa.Column("source_transcript_id", sa.Integer(), nullable=True))
    op.create_index("ix_prescriptions_source_transcript_id", "prescriptions", ["source_transcript_id"], unique=False)
    op.create_foreign_key("fk_prescriptions_source_transcript_id", "prescriptions", "transcripts", ["source_transcript_id"], ["id"], ondelete="SET NULL")


def downgrade() -> None:
    op.drop_constraint("fk_prescriptions_source_transcript_id", "prescriptions", type_="foreignkey")
    op.drop_index("ix_prescriptions_source_transcript_id", table_name="prescriptions")
    op.drop_column("prescriptions", "source_transcript_id")
    op.drop_constraint("fk_clinical_notes_source_transcript_id", "clinical_notes", type_="foreignkey")
    op.drop_index("ix_clinical_notes_source_transcript_id", table_name="clinical_notes")
    op.drop_column("clinical_notes", "source_transcript_id")
