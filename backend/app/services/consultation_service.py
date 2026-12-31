"""Consultation business logic and authorization checks."""

from datetime import date, datetime, time, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.consultation import Consultation, ConsultationStatus
from app.models.patient import Patient
from app.models.user import User, UserRole
from app.schemas.consultation import ConsultationCreate, ConsultationUpdate
from app.services.audit_service import log_activity

# Valid consultation status lifecycle transitions
ALLOWED_STATUS_TRANSITIONS: dict[ConsultationStatus, set[ConsultationStatus]] = {
    ConsultationStatus.CREATED: {
        ConsultationStatus.CREATED,
        ConsultationStatus.IN_PROGRESS,
        ConsultationStatus.COMPLETED,
    },
    ConsultationStatus.IN_PROGRESS: {
        ConsultationStatus.IN_PROGRESS,
        ConsultationStatus.COMPLETED,
    },
    ConsultationStatus.COMPLETED: {
        ConsultationStatus.COMPLETED,
    },
}


def ensure_consultation_access(consultation: Consultation, current_user: User) -> None:
    """Prevent doctors from accessing another doctor's consultation (admins allowed)."""
    if current_user.role != UserRole.ADMIN and consultation.doctor_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access this consultation",
        )


def get_consultation_or_404(
    db: Session,
    consultation_id: int,
    current_user: User,
) -> Consultation:
    """Fetch a consultation and enforce ownership authorization."""
    consultation = db.query(Consultation).filter(Consultation.id == consultation_id).first()
    if not consultation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Consultation not found",
        )
    ensure_consultation_access(consultation, current_user)
    return consultation


def create_consultation(
    db: Session,
    payload: ConsultationCreate,
    current_user: User,
) -> Consultation:
    """Create a consultation linked to an existing patient and authenticated doctor."""
    patient = db.query(Patient).filter(Patient.id == payload.patient_id).first()
    if not patient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient not found",
        )

    # Doctors always own consultations they create; admins may assign another doctor
    doctor_id = payload.doctor_id if current_user.role == UserRole.ADMIN else current_user.id
    doctor = db.query(User).filter(User.id == doctor_id).first()
    if not doctor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Assigned doctor not found",
        )

    consultation = Consultation(
        patient_id=payload.patient_id,
        doctor_id=doctor_id,
        consultation_date=payload.consultation_date or datetime.now(timezone.utc),
        chief_complaint=payload.chief_complaint.strip(),
        status=payload.status,
    )
    db.add(consultation)
    db.commit()
    db.refresh(consultation)

    log_activity(
        db,
        user_id=current_user.id,
        action="CONSULTATION_CREATED",
        entity_type="consultation",
        entity_id=consultation.id,
        details=f"Created consultation for patient {consultation.patient_id}",
    )
    return consultation


def list_consultations(
    db: Session,
    current_user: User,
    *,
    patient_id: int | None = None,
    doctor_id: int | None = None,
    status_filter: ConsultationStatus | None = None,
    consultation_date: date | None = None,
    skip: int = 0,
    limit: int = 20,
) -> tuple[list[Consultation], int]:
    """List consultations with filters, pagination, and role-based scoping."""
    query = db.query(Consultation)

    if current_user.role != UserRole.ADMIN:
        query = query.filter(Consultation.doctor_id == current_user.id)
    elif doctor_id is not None:
        query = query.filter(Consultation.doctor_id == doctor_id)

    if patient_id is not None:
        query = query.filter(Consultation.patient_id == patient_id)
    if status_filter is not None:
        query = query.filter(Consultation.status == status_filter)
    if consultation_date is not None:
        start_dt = datetime.combine(consultation_date, time.min, tzinfo=timezone.utc)
        end_dt = datetime.combine(consultation_date, time.max, tzinfo=timezone.utc)
        query = query.filter(
            Consultation.consultation_date >= start_dt,
            Consultation.consultation_date <= end_dt,
        )

    total = query.count()
    items = (
        query.order_by(Consultation.consultation_date.desc(), Consultation.id.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    return items, total


def update_consultation(
    db: Session,
    consultation_id: int,
    payload: ConsultationUpdate,
    current_user: User,
) -> Consultation:
    """Update a consultation after validating ownership and status transitions."""
    consultation = get_consultation_or_404(db, consultation_id, current_user)
    updates = payload.model_dump(exclude_unset=True)

    if "status" in updates and updates["status"] is not None:
        _validate_status_transition(consultation.status, updates["status"])

    for field, value in updates.items():
        setattr(consultation, field, value)

    db.commit()
    db.refresh(consultation)

    log_activity(
        db,
        user_id=current_user.id,
        action="CONSULTATION_UPDATED",
        entity_type="consultation",
        entity_id=consultation.id,
        details=f"Updated fields: {', '.join(sorted(updates.keys())) or 'none'}",
    )
    return consultation


def update_consultation_status(
    db: Session,
    consultation_id: int,
    new_status: ConsultationStatus,
    current_user: User,
) -> Consultation:
    """Update only the consultation status with transition validation."""
    consultation = get_consultation_or_404(db, consultation_id, current_user)
    _validate_status_transition(consultation.status, new_status)

    old_status = consultation.status
    consultation.status = new_status
    db.commit()
    db.refresh(consultation)

    log_activity(
        db,
        user_id=current_user.id,
        action="CONSULTATION_STATUS_UPDATED",
        entity_type="consultation",
        entity_id=consultation.id,
        details=f"Status changed from {old_status.value} to {new_status.value}",
    )
    return consultation


def _validate_status_transition(
    current_status: ConsultationStatus,
    new_status: ConsultationStatus,
) -> None:
    allowed = ALLOWED_STATUS_TRANSITIONS.get(current_status, set())
    if new_status not in allowed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid status transition from '{current_status.value}' to '{new_status.value}'",
        )
