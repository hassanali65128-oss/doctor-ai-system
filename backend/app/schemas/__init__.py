"""Pydantic schemas package."""

from app.schemas.audit_log import AuditLogBase, AuditLogCreate, AuditLogResponse
from app.schemas.clinical_note import (
    ClinicalNoteBase,
    ClinicalNoteCreate,
    ClinicalNoteResponse,
    ClinicalNoteUpdate,
)
from app.schemas.consultation import (
    ConsultationBase,
    ConsultationCreate,
    ConsultationResponse,
    ConsultationUpdate,
)
from app.schemas.patient import PatientBase, PatientCreate, PatientResponse, PatientUpdate
from app.schemas.prescription import (
    PrescriptionBase,
    PrescriptionCreate,
    PrescriptionItemBase,
    PrescriptionItemCreate,
    PrescriptionItemResponse,
    PrescriptionItemUpdate,
    PrescriptionResponse,
    PrescriptionUpdate,
)
from app.schemas.recording import AudioRecordingBase, AudioRecordingCreate, AudioRecordingResponse
from app.schemas.transcript import (
    TranscriptBase,
    TranscriptCreate,
    TranscriptResponse,
    TranscriptUpdate,
)
from app.schemas.user import UserBase, UserCreate, UserResponse, UserUpdate

__all__ = [
    "AuditLogBase",
    "AuditLogCreate",
    "AuditLogResponse",
    "AudioRecordingBase",
    "AudioRecordingCreate",
    "AudioRecordingResponse",
    "ClinicalNoteBase",
    "ClinicalNoteCreate",
    "ClinicalNoteResponse",
    "ClinicalNoteUpdate",
    "ConsultationBase",
    "ConsultationCreate",
    "ConsultationResponse",
    "ConsultationUpdate",
    "PatientBase",
    "PatientCreate",
    "PatientResponse",
    "PatientUpdate",
    "PrescriptionBase",
    "PrescriptionCreate",
    "PrescriptionItemBase",
    "PrescriptionItemCreate",
    "PrescriptionItemResponse",
    "PrescriptionItemUpdate",
    "PrescriptionResponse",
    "PrescriptionUpdate",
    "TranscriptBase",
    "TranscriptCreate",
    "TranscriptResponse",
    "TranscriptUpdate",
    "UserBase",
    "UserCreate",
    "UserResponse",
    "UserUpdate",
]
