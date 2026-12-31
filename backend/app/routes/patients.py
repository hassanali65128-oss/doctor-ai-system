"""Patient management API routes."""

from fastapi import APIRouter, Depends, Query, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.schemas.patient import PatientCreate, PatientResponse, PatientUpdate
from app.services import patient_service
from app.utils.dependencies import require_doctor_or_admin

router = APIRouter(prefix="/api/patients", tags=["Patients"])


class PatientListResponse(BaseModel):
    """Paginated list of patients."""

    items: list[PatientResponse]
    total: int
    skip: int
    limit: int


@router.post("", response_model=PatientResponse, status_code=status.HTTP_201_CREATED)
def create_patient(
    payload: PatientCreate,
    current_user: User = Depends(require_doctor_or_admin),
    db: Session = Depends(get_db),
):
    """Create a new patient record."""
    return patient_service.create_patient(db, payload, current_user)


@router.get("", response_model=PatientListResponse)
def list_patients(
    search: str | None = Query(default=None, description="Search by name, phone, email, or numeric ID"),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    _current_user: User = Depends(require_doctor_or_admin),
    db: Session = Depends(get_db),
):
    """List patients with search and pagination."""
    items, total = patient_service.list_patients(db, search=search, skip=skip, limit=limit)
    return PatientListResponse(items=items, total=total, skip=skip, limit=limit)


@router.get("/{patient_id}", response_model=PatientResponse)
def get_patient(
    patient_id: int,
    _current_user: User = Depends(require_doctor_or_admin),
    db: Session = Depends(get_db),
):
    """Get patient details by ID."""
    return patient_service.get_patient_or_404(db, patient_id)


@router.put("/{patient_id}", response_model=PatientResponse)
def update_patient(
    patient_id: int,
    payload: PatientUpdate,
    current_user: User = Depends(require_doctor_or_admin),
    db: Session = Depends(get_db),
):
    """Update an existing patient record."""
    return patient_service.update_patient(db, patient_id, payload, current_user)


@router.delete("/{patient_id}", status_code=status.HTTP_200_OK)
def delete_patient(
    patient_id: int,
    current_user: User = Depends(require_doctor_or_admin),
    db: Session = Depends(get_db),
):
    """Safely delete a patient only if no linked consultations or prescriptions exist."""
    patient_service.delete_patient_safe(db, patient_id, current_user)
    return {"message": "Patient deleted successfully"}
