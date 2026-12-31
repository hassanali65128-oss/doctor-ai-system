"""AudioRecording SQLAlchemy model."""

from sqlalchemy import BigInteger, DateTime, Float, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class AudioRecording(Base):
    """Stores metadata and private storage path for consultation audio files."""

    __tablename__ = "audio_recordings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    consultation_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("consultations.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    # Path to private server storage (never inside frontend public directory)
    file_path: Mapped[str] = mapped_column(String(500), nullable=False)
    file_name: Mapped[str] = mapped_column(String(255), nullable=False)
    duration_seconds: Mapped[float | None] = mapped_column(Float, nullable=True)
    file_size: Mapped[int] = mapped_column(BigInteger, nullable=False)
    recording_status: Mapped[str] = mapped_column(String(50), nullable=False, default="uploaded")
    created_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    # Relationships
    consultation = relationship("Consultation", back_populates="recordings")
    transcripts = relationship("Transcript", back_populates="recording", passive_deletes=True)
