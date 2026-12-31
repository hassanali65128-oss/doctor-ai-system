"""Patient management business logic."""

from fastapi import HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.models.consultation import Consultation
from app.models.patient import Patient
from app.models.prescription import Prescription
from app.models.user import User
from app.schemas.patient import PatientCreate, PatientUpdate
from app.services.audit_service import log_activity


def create_patient(db: Session, payload: PatientCreate, current_user: User) -> Patient:
    """Create a new patient record and write an audit log entry."""
    patient = Patient(**payload.model_dump())
    db.add(patient)
    db.commit()
    db.refresh(patient)

    log_activity(
        db,
        user_id=current_user.id,
        action="PATIENT_CREATED",
        entity_type="patient",
        entity_id=patient.id,
        details="Created patient record",
    )
    return patient


def list_patients(
    db: Session,
    *,
    search: str | None = None,
    skip: int = 0,
    limit: int = 20,
) -> tuple[list[Patient], int]:
    """List patients with optional search and pagination."""
    query = db.query(Patient)
    if search:
        term = f"%{search.strip()}%"
        filters = [
            Patient.full_name.ilike(term),
            Patient.phone.ilike(term),
            Patient.email.ilike(term),
        ]
        if search.strip().isdigit():
            filters.append(Patient.id == int(search.strip()))
        query = query.filter(or_(*filters))

    total = query.count()
    items = query.order_by(Patient.created_at.desc(), Patient.id.desc()).offset(skip).limit(limit).all()
    return items, total


def get_patient_or_404(db: Session, patient_id: int) -> Patient:
    """Fetch a patient by ID or raise HTTP 404."""
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient not found",
        )
    return patient


def update_patient(
    db: Session,
    patient_id: int,
    payload: PatientUpdate,
    current_user: User,
) -> Patient:
    """Update an existing patient record."""
    patient = get_patient_or_404(db, patient_id)
    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(patient, field, value)

    db.commit()
    db.refresh(patient)

    log_activity(
        db,
        user_id=current_user.id,
        action="PATIENT_UPDATED",
        entity_type="patient",
        entity_id=patient.id,
        details=f"Updated fields: {', '.join(sorted(updates.keys())) or 'none'}",
    )
    return patient


def delete_patient_safe(db: Session, patient_id: int, current_user: User) -> None:
    """Safely delete a patient only if no medical records are linked."""
    patient = get_patient_or_404(db, patient_id)
    has_consultations = (
        db.query(Consultation.id).filter(Consultation.patient_id == patient_id).first() is not None
    )
    has_prescriptions = (
        db.query(Prescription.id).filter(Prescription.patient_id == patient_id).first() is not None
    )
    if has_consultations or has_prescriptions:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Cannot delete patient because linked consultations or prescriptions exist. "
                "Medical records are preserved."
            ),
        )

    db.delete(patient)
    db.commit()

    log_activity(
        db,
        user_id=current_user.id,
        action="PATIENT_DELETED",
        entity_type="patient",
        entity_id=patient_id,
        details="Deleted patient record with no linked medical history",
    )
