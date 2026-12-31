"""Clinical notes (SOAP) API routes."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.clinical_note import ClinicalNote, ClinicalNoteStatus
from app.models.user import User, UserRole
from app.schemas.clinical_note import (
    ClinicalNoteCreate,
    ClinicalNoteResponse,
    ClinicalNoteUpdate,
)
from app.services.audit_service import log_activity
from app.services.consultation_service import get_consultation_or_404
from app.utils.dependencies import require_doctor_or_admin

router = APIRouter(prefix="/api/clinical-notes", tags=["Clinical Notes"])


def _get_note_or_404(db: Session, note_id: int, current_user: User) -> ClinicalNote:
    note = db.query(ClinicalNote).filter(ClinicalNote.id == note_id).first()
    if not note:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Clinical note not found",
        )
    if current_user.role != UserRole.ADMIN and note.doctor_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access this clinical note",
        )
    return note


@router.post("", response_model=ClinicalNoteResponse, status_code=status.HTTP_201_CREATED)
def create_clinical_note(
    payload: ClinicalNoteCreate,
    current_user: User = Depends(require_doctor_or_admin),
    db: Session = Depends(get_db),
):
    """Create a new SOAP clinical note draft linked to a consultation."""
    consultation = get_consultation_or_404(db, payload.consultation_id, current_user)
    doctor_id = consultation.doctor_id if current_user.role == UserRole.ADMIN else current_user.id

    note = ClinicalNote(
        consultation_id=consultation.id,
        doctor_id=doctor_id,
        subjective=payload.subjective,
        objective=payload.objective,
        assessment=payload.assessment,
        plan=payload.plan,
        # New notes always start as draft; approval requires the explicit /approve endpoint
        status=ClinicalNoteStatus.DRAFT,
        approved_at=None,
    )
    db.add(note)
    db.commit()
    db.refresh(note)

    log_activity(
        db,
        user_id=current_user.id,
        action="CLINICAL_NOTE_CREATED",
        entity_type="clinical_note",
        entity_id=note.id,
        details=f"Created draft SOAP note for consultation {consultation.id}",
    )
    return note


@router.get("", response_model=list[ClinicalNoteResponse])
def list_clinical_notes(
    consultation_id: int | None = Query(default=None, gt=0),
    status_filter: ClinicalNoteStatus | None = Query(default=None, alias="status"),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(require_doctor_or_admin),
    db: Session = Depends(get_db),
):
    """List clinical notes visible to the authenticated user."""
    query = db.query(ClinicalNote)
    if current_user.role != UserRole.ADMIN:
        query = query.filter(ClinicalNote.doctor_id == current_user.id)
    if consultation_id is not None:
        query = query.filter(ClinicalNote.consultation_id == consultation_id)
    if status_filter is not None:
        query = query.filter(ClinicalNote.status == status_filter)
    return (
        query.order_by(ClinicalNote.updated_at.desc(), ClinicalNote.id.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )


@router.get("/{note_id}", response_model=ClinicalNoteResponse)
def get_clinical_note(
    note_id: int,
    current_user: User = Depends(require_doctor_or_admin),
    db: Session = Depends(get_db),
):
    """Get a single clinical note (ownership enforced)."""
    return _get_note_or_404(db, note_id, current_user)


@router.put("/{note_id}", response_model=ClinicalNoteResponse)
def update_clinical_note(
    note_id: int,
    payload: ClinicalNoteUpdate,
    current_user: User = Depends(require_doctor_or_admin),
    db: Session = Depends(get_db),
):
    """Update a draft clinical note. Approved notes are immutable and cannot be overwritten."""
    note = _get_note_or_404(db, note_id, current_user)
    if note.status == ClinicalNoteStatus.APPROVED:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Approved clinical notes cannot be modified. Create a new note draft instead.",
        )

    updates = payload.model_dump(exclude_unset=True)
    # Prevent bypassing the /approve endpoint through PUT
    updates.pop("status", None)
    updates.pop("approved_at", None)

    for field, value in updates.items():
        setattr(note, field, value)

    db.commit()
    db.refresh(note)

    log_activity(
        db,
        user_id=current_user.id,
        action="CLINICAL_NOTE_UPDATED",
        entity_type="clinical_note",
        entity_id=note.id,
        details=f"Updated draft fields: {', '.join(sorted(updates.keys())) or 'none'}",
    )
    return note


@router.post("/{note_id}/approve", response_model=ClinicalNoteResponse)
def approve_clinical_note(
    note_id: int,
    current_user: User = Depends(require_doctor_or_admin),
    db: Session = Depends(get_db),
):
    """Approve a draft clinical note and record the approval timestamp."""
    note = _get_note_or_404(db, note_id, current_user)
    if note.status == ClinicalNoteStatus.APPROVED:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Clinical note is already approved",
        )

    note.status = ClinicalNoteStatus.APPROVED
    note.approved_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(note)

    log_activity(
        db,
        user_id=current_user.id,
        action="CLINICAL_NOTE_APPROVED",
        entity_type="clinical_note",
        entity_id=note.id,
        details=f"Approved clinical note for consultation {note.consultation_id}",
    )
    return note
