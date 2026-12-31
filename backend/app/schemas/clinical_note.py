"""Pydantic v2 schemas for ClinicalNote entity."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.clinical_note import ClinicalNoteStatus


class ClinicalNoteBase(BaseModel):
    """Shared clinical note (SOAP) fields."""

    consultation_id: int = Field(..., gt=0)
    doctor_id: int = Field(..., gt=0)
    subjective: str = ""
    objective: str = ""
    assessment: str = ""
    plan: str = ""
    status: ClinicalNoteStatus = ClinicalNoteStatus.DRAFT


class ClinicalNoteCreate(ClinicalNoteBase):
    """Schema for creating a clinical note draft."""


class ClinicalNoteUpdate(BaseModel):
    """Schema for updating a clinical note."""

    subjective: str | None = None
    objective: str | None = None
    assessment: str | None = None
    plan: str | None = None
    status: ClinicalNoteStatus | None = None
    approved_at: datetime | None = None


class ClinicalNoteResponse(ClinicalNoteBase):
    """Clinical note response schema."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    source_transcript_id: int | None = None
    approved_at: datetime | None
    created_at: datetime
    updated_at: datetime
