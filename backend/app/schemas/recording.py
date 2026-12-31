"""Pydantic v2 schemas for AudioRecording entity."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class AudioRecordingBase(BaseModel):
    """Shared audio recording metadata fields."""

    consultation_id: int = Field(..., gt=0)
    file_path: str = Field(..., min_length=1, max_length=500)
    file_name: str = Field(..., min_length=1, max_length=255)
    duration_seconds: float | None = Field(default=None, ge=0)
    file_size: int = Field(..., ge=0)
    recording_status: str = Field(default="uploaded", min_length=1, max_length=50)


class AudioRecordingCreate(AudioRecordingBase):
    """Schema for creating an audio recording metadata record."""


class AudioRecordingResponse(AudioRecordingBase):
    """Audio recording metadata response schema."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
