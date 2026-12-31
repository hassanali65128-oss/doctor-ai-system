"""Transcript SQLAlchemy model."""

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Transcript(Base):
    """Stores speech-to-text transcripts for a consultation."""

    __tablename__ = "transcripts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    consultation_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("consultations.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    recording_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("audio_recordings.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    transcript_text: Mapped[str] = mapped_column(Text, nullable=False)
    language: Mapped[str | None] = mapped_column(String(20), nullable=True)
    transcription_status: Mapped[str] = mapped_column(String(50), nullable=False, default="completed")
    created_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    # Relationships
    consultation = relationship("Consultation", back_populates="transcripts")
    recording = relationship("AudioRecording", back_populates="transcripts")
