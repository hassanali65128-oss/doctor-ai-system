"""Private audio upload and metadata API routes."""

import os
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.consultation import Consultation
from app.models.recording import AudioRecording
from app.models.user import User, UserRole
from app.schemas.recording import AudioRecordingCreate, AudioRecordingResponse
from app.services.audit_service import log_activity
from app.services.consultation_service import get_consultation_or_404
from app.utils.dependencies import require_doctor_or_admin

router = APIRouter(prefix="/api/recordings", tags=["Recordings"])

_AUDIO_TYPES = {
    ".aac", ".flac", ".m4a", ".mp3", ".mp4", ".ogg", ".wav", ".webm"
}
_MAX_AUDIO_BYTES = int(os.getenv("MAX_AUDIO_UPLOAD_MB", "25")) * 1024 * 1024
_AUDIO_ROOT = Path(
    os.getenv("AUDIO_STORAGE_DIR", str(Path(__file__).resolve().parents[2] / "private_storage" / "audio"))
).resolve()


def resolve_audio_path(file_path: str) -> Path:
    """Resolve a stored audio name safely inside the private audio directory."""
    supplied_path = Path(file_path)
    candidate = (supplied_path if supplied_path.is_absolute() else _AUDIO_ROOT / supplied_path).resolve()
    if not candidate.is_relative_to(_AUDIO_ROOT) or not candidate.is_file():
        raise HTTPException(status_code=404, detail="Audio file not found")
    return candidate


@router.post("/upload", response_model=AudioRecordingResponse, status_code=status.HTTP_201_CREATED)
async def upload_recording(
    consultation_id: int = Form(..., gt=0),
    file: UploadFile = File(...),
    current_user: User = Depends(require_doctor_or_admin),
    db: Session = Depends(get_db),
):
    """Store a size-limited audio file outside the public web root."""
    consultation = get_consultation_or_404(db, consultation_id, current_user)
    original_name = Path(file.filename or "recording").name
    suffix = Path(original_name).suffix.lower()
    if suffix not in _AUDIO_TYPES:
        raise HTTPException(status_code=415, detail="Use a supported audio file (webm, wav, mp3, m4a, ogg, flac or aac)")

    _AUDIO_ROOT.mkdir(parents=True, exist_ok=True)
    stored_path = (_AUDIO_ROOT / f"{uuid4().hex}{suffix}").resolve()
    total = 0
    try:
        with stored_path.open("wb") as destination:
            while chunk := await file.read(1024 * 1024):
                total += len(chunk)
                if total > _MAX_AUDIO_BYTES:
                    raise HTTPException(status_code=413, detail="Audio file exceeds the configured upload limit")
                destination.write(chunk)
        if total == 0:
            raise HTTPException(status_code=422, detail="The uploaded audio file is empty")

        recording = AudioRecording(
            consultation_id=consultation.id,
            file_path=stored_path.name,
            file_name=original_name[:255],
            file_size=total,
            recording_status="uploaded",
        )
        db.add(recording)
        db.commit()
        db.refresh(recording)
        log_activity(
            db,
            user_id=current_user.id,
            action="AUDIO_RECORDING_UPLOADED",
            entity_type="audio_recording",
            entity_id=recording.id,
            details=f"Uploaded audio for consultation {consultation.id} ({total} bytes)",
        )
        return recording
    except Exception:
        if stored_path.exists():
            stored_path.unlink()
        if db.is_active:
            db.rollback()
        raise
    finally:
        await file.close()


@router.post("", response_model=AudioRecordingResponse, status_code=status.HTTP_201_CREATED)
def create_recording_metadata(
    payload: AudioRecordingCreate,
    current_user: User = Depends(require_doctor_or_admin),
    db: Session = Depends(get_db),
):
    """Store audio recording metadata for an authorized consultation."""
    consultation = get_consultation_or_404(db, payload.consultation_id, current_user)
    recording = AudioRecording(**payload.model_dump())
    db.add(recording)
    db.commit()
    db.refresh(recording)

    log_activity(
        db,
        user_id=current_user.id,
        action="RECORDING_METADATA_CREATED",
        entity_type="audio_recording",
        entity_id=recording.id,
        details=f"Recorded audio metadata for consultation {consultation.id}",
    )
    return recording


@router.get("", response_model=list[AudioRecordingResponse])
def list_recordings(
    consultation_id: int | None = Query(default=None, gt=0),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(require_doctor_or_admin),
    db: Session = Depends(get_db),
):
    """List recording metadata scoped to the authenticated doctor's consultations."""
    query = db.query(AudioRecording).join(Consultation, AudioRecording.consultation_id == Consultation.id)
    if current_user.role != UserRole.ADMIN:
        query = query.filter(Consultation.doctor_id == current_user.id)
    if consultation_id is not None:
        query = query.filter(AudioRecording.consultation_id == consultation_id)
    return (
        query.order_by(AudioRecording.created_at.desc(), AudioRecording.id.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )


@router.get("/{recording_id}", response_model=AudioRecordingResponse)
def get_recording(
    recording_id: int,
    current_user: User = Depends(require_doctor_or_admin),
    db: Session = Depends(get_db),
):
    """Retrieve audio recording metadata (ownership enforced)."""
    recording = db.query(AudioRecording).filter(AudioRecording.id == recording_id).first()
    if not recording:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Audio recording not found",
        )
    # Enforce ownership via parent consultation
    get_consultation_or_404(db, recording.consultation_id, current_user)
    return recording


@router.get("/{recording_id}/audio")
def download_recording_audio(
    recording_id: int,
    current_user: User = Depends(require_doctor_or_admin),
    db: Session = Depends(get_db),
):
    """Stream private audio only after the consultation ownership check."""
    recording = db.query(AudioRecording).filter(AudioRecording.id == recording_id).first()
    if not recording:
        raise HTTPException(status_code=404, detail="Audio recording not found")
    get_consultation_or_404(db, recording.consultation_id, current_user)
    path = resolve_audio_path(recording.file_path)
    return FileResponse(path, filename=recording.file_name, media_type="application/octet-stream")
