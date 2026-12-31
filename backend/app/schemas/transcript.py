"""Pydantic v2 schemas for Transcript entity."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class TranscriptBase(BaseModel):
    """Shared transcript fields."""

    consultation_id: int = Field(..., gt=0)
    recording_id: int | None = Field(default=None, gt=0)
    transcript_text: str = Field(..., min_length=1)
    language: str | None = Field(default=None, max_length=20)
    transcription_status: str = Field(default="completed", min_length=1, max_length=50)


class TranscriptCreate(TranscriptBase):
    """Schema for creating a transcript version."""


class TranscriptUpdate(BaseModel):
    """Schema for updating a transcript."""

    transcript_text: str | None = Field(default=None, min_length=1)
    language: str | None = Field(default=None, max_length=20)
    transcription_status: str | None = Field(default=None, min_length=1, max_length=50)


class TranscriptResponse(TranscriptBase):
    """Transcript response schema."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    updated_at: datetime
