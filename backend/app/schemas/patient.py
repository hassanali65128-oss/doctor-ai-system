"""Pydantic v2 schemas for Patient entity."""

from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field


class PatientBase(BaseModel):
    """Shared patient fields."""

    full_name: str = Field(..., min_length=1, max_length=150)
    date_of_birth: date
    gender: str = Field(..., min_length=1, max_length=30)
    phone: str = Field(..., min_length=5, max_length=30)
    email: str | None = Field(default=None, max_length=255)
    address: str | None = None
    allergies: str | None = None
    medical_history: str | None = None


class PatientCreate(PatientBase):
    """Schema for creating a new patient."""


class PatientUpdate(BaseModel):
    """Schema for partially updating a patient."""

    full_name: str | None = Field(default=None, min_length=1, max_length=150)
    date_of_birth: date | None = None
    gender: str | None = Field(default=None, min_length=1, max_length=30)
    phone: str | None = Field(default=None, min_length=5, max_length=30)
    email: str | None = Field(default=None, max_length=255)
    address: str | None = None
    allergies: str | None = None
    medical_history: str | None = None


class PatientResponse(PatientBase):
    """Patient response schema."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    updated_at: datetime
