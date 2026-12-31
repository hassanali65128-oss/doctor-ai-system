"""Pydantic v2 schemas for Consultation entity."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.consultation import ConsultationStatus


class ConsultationBase(BaseModel):
    """Shared consultation fields."""

    patient_id: int = Field(..., gt=0)
    doctor_id: int = Field(..., gt=0)
    consultation_date: datetime | None = None
    chief_complaint: str = Field(..., min_length=1)
    status: ConsultationStatus = ConsultationStatus.CREATED


class ConsultationCreate(ConsultationBase):
    """Schema for creating a consultation."""


class ConsultationUpdate(BaseModel):
    """Schema for updating a consultation."""

    consultation_date: datetime | None = None
    chief_complaint: str | None = Field(default=None, min_length=1)
    status: ConsultationStatus | None = None


class ConsultationResponse(BaseModel):
    """Consultation response schema."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    patient_id: int
    doctor_id: int
    consultation_date: datetime
    chief_complaint: str
    status: ConsultationStatus
    created_at: datetime
    updated_at: datetime
