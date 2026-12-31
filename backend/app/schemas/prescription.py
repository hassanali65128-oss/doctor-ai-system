"""Pydantic v2 schemas for Prescription and PrescriptionItem entities."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.prescription import PrescriptionStatus


class PrescriptionItemBase(BaseModel):
    """Shared prescription item fields."""

    medicine_name: str = Field(..., min_length=1, max_length=200)
    strength: str | None = Field(default=None, max_length=100)
    dosage: str = Field(..., min_length=1, max_length=100)
    frequency: str = Field(..., min_length=1, max_length=100)
    duration: str | None = Field(default=None, max_length=100)
    route: str | None = Field(default=None, max_length=100)
    quantity: str | None = Field(default=None, max_length=50)
    additional_instructions: str | None = None


class PrescriptionItemCreate(PrescriptionItemBase):
    """Schema for creating a prescription item."""


class PrescriptionItemUpdate(BaseModel):
    """Schema for updating a prescription item."""

    medicine_name: str | None = Field(default=None, min_length=1, max_length=200)
    strength: str | None = Field(default=None, max_length=100)
    dosage: str | None = Field(default=None, min_length=1, max_length=100)
    frequency: str | None = Field(default=None, min_length=1, max_length=100)
    duration: str | None = Field(default=None, max_length=100)
    route: str | None = Field(default=None, max_length=100)
    quantity: str | None = Field(default=None, max_length=50)
    additional_instructions: str | None = None


class PrescriptionItemResponse(PrescriptionItemBase):
    """Prescription item response schema."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    prescription_id: int


class PrescriptionBase(BaseModel):
    """Shared prescription fields."""

    consultation_id: int = Field(..., gt=0)
    doctor_id: int = Field(..., gt=0)
    patient_id: int = Field(..., gt=0)
    status: PrescriptionStatus = PrescriptionStatus.DRAFT
    instructions: str | None = None


class PrescriptionCreate(PrescriptionBase):
    """Schema for creating a prescription draft with optional items."""

    items: list[PrescriptionItemCreate] = Field(default_factory=list)


class PrescriptionUpdate(BaseModel):
    """Schema for updating a prescription header."""

    status: PrescriptionStatus | None = None
    instructions: str | None = None
    approved_at: datetime | None = None


class PrescriptionResponse(PrescriptionBase):
    """Prescription response schema including line items."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    source_transcript_id: int | None = None
    approved_at: datetime | None
    created_at: datetime
    updated_at: datetime
    items: list[PrescriptionItemResponse] = Field(default_factory=list)
