"""Consultation API routes."""

from datetime import date

from fastapi import APIRouter, Depends, Query, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.consultation import ConsultationStatus
from app.models.user import User
from app.schemas.consultation import ConsultationCreate, ConsultationResponse, ConsultationUpdate
from app.services import consultation_service
from app.utils.dependencies import require_doctor_or_admin

router = APIRouter(prefix="/api/consultations", tags=["Consultations"])


class ConsultationListResponse(BaseModel):
    """Paginated list of consultations."""

    items: list[ConsultationResponse]
    total: int
    skip: int
    limit: int


class ConsultationStatusUpdate(BaseModel):
    """Payload for updating consultation lifecycle status."""

    status: ConsultationStatus


@router.post("", response_model=ConsultationResponse, status_code=status.HTTP_201_CREATED)
def create_consultation(
    payload: ConsultationCreate,
    current_user: User = Depends(require_doctor_or_admin),
    db: Session = Depends(get_db),
):
    """Create a consultation associated with an existing patient and doctor."""
    return consultation_service.create_consultation(db, payload, current_user)


@router.get("", response_model=ConsultationListResponse)
def list_consultations(
    patient_id: int | None = Query(default=None, gt=0),
    doctor_id: int | None = Query(default=None, gt=0),
    status_filter: ConsultationStatus | None = Query(default=None, alias="status"),
    consultation_date: date | None = Query(default=None),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(require_doctor_or_admin),
    db: Session = Depends(get_db),
):
    """List consultations with filtering and pagination (scoped to authenticated doctor)."""
    items, total = consultation_service.list_consultations(
        db,
        current_user,
        patient_id=patient_id,
        doctor_id=doctor_id,
        status_filter=status_filter,
        consultation_date=consultation_date,
        skip=skip,
        limit=limit,
    )
    return ConsultationListResponse(items=items, total=total, skip=skip, limit=limit)


@router.get("/{consultation_id}", response_model=ConsultationResponse)
def get_consultation(
    consultation_id: int,
    current_user: User = Depends(require_doctor_or_admin),
    db: Session = Depends(get_db),
):
    """Retrieve a single consultation (ownership enforced)."""
    return consultation_service.get_consultation_or_404(db, consultation_id, current_user)


@router.put("/{consultation_id}", response_model=ConsultationResponse)
def update_consultation(
    consultation_id: int,
    payload: ConsultationUpdate,
    current_user: User = Depends(require_doctor_or_admin),
    db: Session = Depends(get_db),
):
    """Update consultation details (ownership and status transition enforced)."""
    return consultation_service.update_consultation(db, consultation_id, payload, current_user)


@router.patch("/{consultation_id}/status", response_model=ConsultationResponse)
def update_consultation_status(
    consultation_id: int,
    payload: ConsultationStatusUpdate,
    current_user: User = Depends(require_doctor_or_admin),
    db: Session = Depends(get_db),
):
    """Update consultation lifecycle status."""
    return consultation_service.update_consultation_status(
        db, consultation_id, payload.status, current_user
    )
