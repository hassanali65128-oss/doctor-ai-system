"""Transcript creation, Gemini speech-to-text and reviewed draft extraction."""

import os
import re

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.consultation import Consultation
from app.models.recording import AudioRecording
from app.models.transcript import Transcript
from app.models.user import User, UserRole
from app.schemas.generated_drafts import DraftGenerationResponse
from app.routes.recordings import resolve_audio_path
from app.schemas.transcript import TranscriptCreate, TranscriptResponse
from app.services.audit_service import log_activity
from app.services.consultation_service import get_consultation_or_404
from app.services.recording_service import transcribe_audio_locally, transcribe_audio_with_gemini
from app.services.draft_generation import generate_drafts
from app.utils.dependencies import require_doctor_or_admin

router = APIRouter(prefix="/api/transcripts", tags=["Transcripts"])


def _extract_review_draft(text: str) -> dict:
    """Extract only literal patient statements and explicitly spoken observations."""
    sentences = re.split(r"(?<=[.!?])\s+|\n+", text.strip())
    subjective = [
        sentence.strip()
        for sentence in sentences
        if re.search(r"\b(reports?|states?|says|complains?|denies|describes|experiences|pain|symptoms?)\b", sentence, re.I)
    ]
    vitals = []
    patterns = (
        ("Blood pressure", r"\b(?:bp|blood pressure)\s*[:=]?\s*(\d{2,3}\s*/\s*\d{2,3})\b"),
        ("Pulse", r"\b(?:pulse|heart rate|hr)\s*[:=]?\s*(\d{2,3})\s*(?:bpm)?\b"),
        ("Temperature", r"\b(?:temperature|temp)\s*[:=]?\s*(\d{2,3}(?:\.\d+)?)\s*(?:°\s*)?([fc])?\b"),
        ("Oxygen saturation", r"\b(?:spo2|oxygen saturation)\s*[:=]?\s*(\d{1,3})\s*%?\b"),
    )
    for label, pattern in patterns:
        match = re.search(pattern, text, re.I)
        if match:
            value = " ".join(part for part in match.groups() if part)
            vitals.append(f"{label}: {value}")

    def explicit_section(name: str) -> str:
        match = re.search(rf"\b{name}\s*:\s*([^\n.!?]+(?:[.!?]|$))", text, re.I)
        return match.group(1).strip() if match else ""

    return {
        "subjective": " ".join(subjective),
        "objective": "; ".join(vitals),
        "assessment": explicit_section("assessment"),
        "plan": explicit_section("plan"),
        "review_required": True,
        "method": "local literal extraction; no diagnosis or treatment inference",
    }


@router.post("/from-recording/{recording_id}", response_model=TranscriptResponse, status_code=status.HTTP_201_CREATED)
def transcribe_recording(
    recording_id: int,
    force: bool = Query(default=False),
    current_user: User = Depends(require_doctor_or_admin),
    db: Session = Depends(get_db),
):
    """Run the configured transcription provider on this user's private audio."""
    recording = db.query(AudioRecording).filter(AudioRecording.id == recording_id).first()
    if not recording:
        raise HTTPException(status_code=404, detail="Audio recording not found")
    consultation = get_consultation_or_404(db, recording.consultation_id, current_user)
    audio_path = resolve_audio_path(recording.file_path)
    transcript = None if force else db.query(Transcript).filter(Transcript.recording_id == recording.id).order_by(Transcript.id.desc()).first()
    if transcript is None:
        provider = os.getenv("TRANSCRIPTION_PROVIDER", "gemini").strip().lower()
        if provider == "gemini":
            text, language = transcribe_audio_with_gemini(str(audio_path))
        elif provider == "local":
            text, language = transcribe_audio_locally(str(audio_path))
        else:
            raise HTTPException(status_code=503, detail="TRANSCRIPTION_PROVIDER must be 'gemini' or 'local'")
        if not text.strip():
            raise HTTPException(status_code=422, detail="No speech was detected in the audio")
        transcript = Transcript(
            consultation_id=consultation.id,
            recording_id=recording.id,
            transcript_text=text.strip(),
            language=language,
            transcription_status="completed",
        )
        db.add(transcript)
        db.commit()
        db.refresh(transcript)
    generate_drafts(db, transcript, consultation)
    log_activity(db, user_id=current_user.id, action="TRANSCRIPT_TRANSCRIBED", entity_type="transcript", entity_id=transcript.id, details=f"Transcribed recording {recording.id} with configured provider")
    return transcript


@router.post("/{transcript_id}/extract", response_model=DraftGenerationResponse)
def extract_transcript_draft(
    transcript_id: int,
    current_user: User = Depends(require_doctor_or_admin),
    db: Session = Depends(get_db),
):
    """Generate idempotent, persisted SOAP and prescription drafts for review."""
    transcript = db.query(Transcript).filter(Transcript.id == transcript_id).first()
    if not transcript:
        raise HTTPException(status_code=404, detail="Transcript not found")
    consultation = get_consultation_or_404(db, transcript.consultation_id, current_user)
    draft = generate_drafts(db, transcript, consultation)
    log_activity(db, user_id=current_user.id, action="TRANSCRIPT_EXTRACTED", entity_type="transcript", entity_id=transcript.id, details="Generated source-linked SOAP and prescription drafts")
    return draft


@router.post("/{transcript_id}/regenerate", response_model=DraftGenerationResponse)
def regenerate_transcript_drafts(
    transcript_id: int,
    current_user: User = Depends(require_doctor_or_admin),
    db: Session = Depends(get_db),
):
    """Create a fresh review version while preserving prior approved versions."""
    transcript = db.query(Transcript).filter(Transcript.id == transcript_id).first()
    if not transcript:
        raise HTTPException(status_code=404, detail="Transcript not found")
    consultation = get_consultation_or_404(db, transcript.consultation_id, current_user)
    result = generate_drafts(db, transcript, consultation, regenerate=True)
    log_activity(db, user_id=current_user.id, action="TRANSCRIPT_DRAFTS_REGENERATED", entity_type="transcript", entity_id=transcript.id, details="Created new source-linked clinical and prescription drafts")
    return result


@router.post("", response_model=TranscriptResponse, status_code=status.HTTP_201_CREATED)
def create_transcript(
    payload: TranscriptCreate,
    current_user: User = Depends(require_doctor_or_admin),
    db: Session = Depends(get_db),
):
    """Store a transcript version for an authorized consultation."""
    consultation = get_consultation_or_404(db, payload.consultation_id, current_user)
    if payload.recording_id is not None:
        recording = (
            db.query(AudioRecording)
            .filter(
                AudioRecording.id == payload.recording_id,
                AudioRecording.consultation_id == consultation.id,
            )
            .first()
        )
        if not recording:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Linked audio recording not found for this consultation",
            )

    transcript = Transcript(**payload.model_dump())
    db.add(transcript)
    db.commit()
    db.refresh(transcript)

    log_activity(
        db,
        user_id=current_user.id,
        action="TRANSCRIPT_CREATED",
        entity_type="transcript",
        entity_id=transcript.id,
        details=f"Stored transcript metadata for consultation {consultation.id}",
    )
    return transcript


@router.get("", response_model=list[TranscriptResponse])
def list_transcripts(
    consultation_id: int | None = Query(default=None, gt=0),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(require_doctor_or_admin),
    db: Session = Depends(get_db),
):
    """List transcripts scoped to the authenticated doctor's consultations."""
    query = db.query(Transcript).join(Consultation, Transcript.consultation_id == Consultation.id)
    if current_user.role != UserRole.ADMIN:
        query = query.filter(Consultation.doctor_id == current_user.id)
    if consultation_id is not None:
        query = query.filter(Transcript.consultation_id == consultation_id)
    return (
        query.order_by(Transcript.created_at.desc(), Transcript.id.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )


@router.get("/{transcript_id}", response_model=TranscriptResponse)
def get_transcript(
    transcript_id: int,
    current_user: User = Depends(require_doctor_or_admin),
    db: Session = Depends(get_db),
):
    """Retrieve a transcript record (ownership enforced)."""
    transcript = db.query(Transcript).filter(Transcript.id == transcript_id).first()
    if not transcript:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Transcript not found",
        )
    get_consultation_or_404(db, transcript.consultation_id, current_user)
    return transcript
