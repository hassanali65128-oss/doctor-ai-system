"""Dashboard summary API route returning live PostgreSQL statistics."""

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.audit_log import AuditLog
from app.models.clinical_note import ClinicalNote, ClinicalNoteStatus
from app.models.consultation import Consultation
from app.models.patient import Patient
from app.models.prescription import Prescription, PrescriptionStatus
from app.models.user import User, UserRole
from app.schemas.audit_log import AuditLogResponse
from app.schemas.consultation import ConsultationResponse
from app.utils.dependencies import require_doctor_or_admin

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


class DashboardSummaryResponse(BaseModel):
    """Aggregated statistics and recent activity for the dashboard."""

    total_patients: int
    total_consultations: int
    notes_pending_approval: int
    approved_prescriptions_count: int
    recent_consultations: list[ConsultationResponse]
    recent_activity: list[AuditLogResponse]


@router.get("/summary", response_model=DashboardSummaryResponse)
def get_dashboard_summary(
    current_user: User = Depends(require_doctor_or_admin),
    db: Session = Depends(get_db),
):
    """Return real database statistics scoped to the authenticated doctor (or global for admin)."""
    total_patients = db.query(Patient).count()

    consultations_q = db.query(Consultation)
    notes_q = db.query(ClinicalNote).filter(ClinicalNote.status == ClinicalNoteStatus.DRAFT)
    rx_q = db.query(Prescription).filter(Prescription.status == PrescriptionStatus.APPROVED)
    activity_q = db.query(AuditLog)

    if current_user.role != UserRole.ADMIN:
        consultations_q = consultations_q.filter(Consultation.doctor_id == current_user.id)
        notes_q = notes_q.filter(ClinicalNote.doctor_id == current_user.id)
        rx_q = rx_q.filter(Prescription.doctor_id == current_user.id)
        activity_q = activity_q.filter(AuditLog.user_id == current_user.id)

    recent_consultations = (
        consultations_q.order_by(Consultation.consultation_date.desc(), Consultation.id.desc())
        .limit(5)
        .all()
    )
    recent_activity = (
        activity_q.order_by(AuditLog.created_at.desc(), AuditLog.id.desc())
        .limit(10)
        .all()
    )

    return DashboardSummaryResponse(
        total_patients=total_patients,
        total_consultations=consultations_q.count(),
        notes_pending_approval=notes_q.count(),
        approved_prescriptions_count=rx_q.count(),
        recent_consultations=recent_consultations,
        recent_activity=recent_activity,
    )
