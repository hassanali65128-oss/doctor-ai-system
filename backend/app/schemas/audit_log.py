"""Pydantic v2 schemas for AuditLog entity."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class AuditLogBase(BaseModel):
    """Shared audit log fields."""

    user_id: int | None = Field(default=None, gt=0)
    action: str = Field(..., min_length=1, max_length=100)
    entity_type: str = Field(..., min_length=1, max_length=100)
    entity_id: int = Field(..., ge=0)
    details: str | None = None


class AuditLogCreate(AuditLogBase):
    """Schema for creating an audit log entry."""


class AuditLogResponse(AuditLogBase):
    """Audit log response schema."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
