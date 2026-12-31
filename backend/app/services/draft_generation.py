"""Conservative, source-grounded draft generation from a transcript.

This project has no configured LLM. The implementation therefore copies explicit
statements and orders only; it must not infer diagnoses or medication directions.
"""

import re

from sqlalchemy.orm import Session

from app.models.clinical_note import ClinicalNote, ClinicalNoteStatus
from app.models.consultation import Consultation
from app.models.prescription import Prescription, PrescriptionItem, PrescriptionStatus
from app.models.transcript import Transcript
from app.schemas.generated_drafts import DraftGenerationResponse


def _sentences(text: str) -> list[str]:
    return [part.strip() for part in re.split(r"(?<=[.!?])\s+|\n+", text.strip()) if part.strip()]


def _explicit_section(text: str, label: str) -> str:
    match = re.search(rf"(?im)^\s*{label}\s*:\s*(.+?)(?=\n\s*[A-Z][\w ]*\s*:|$)", text)
    return match.group(1).strip() if match else ""


def _medication_orders(text: str) -> list[dict[str, str | None]]:
    """Parse only explicit medication commands inside a doctor's Plan section."""
    plan = _explicit_section(text, "plan")
    if not plan:
        return []
    orders: list[dict[str, str | None]] = []
    for statement in _sentences(plan):
        match = re.search(
            r"\b(?:start|prescribe|order|give)\s+([A-Za-z][A-Za-z0-9-]*(?:\s+[A-Za-z][A-Za-z0-9-]*)?)"
            r"(?:\s+(\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|mL|%|units?)))?"
            r"(?:\s+(?:by\s+)?(oral|po|topical|inhaled|intravenous|iv|intramuscular|im|subcutaneous|sc))?"
            r"(?:\s+(?:once|twice|three times|\d+ times)\s+(?:daily|a day|per day))?"
            r"(?:\s+for\s+(\d+\s*(?:days?|weeks?)))?",
            statement,
            re.I,
        )
        if not match:
            continue
        medicine, strength, route, duration = match.groups()
        tail = statement[match.end():]
        freq_match = re.search(r"\b(once|twice|three times|\d+ times)\s+(daily|a day|per day)\b", statement, re.I)
        dose_match = re.search(r"\b(\d+(?:\.\d+)?\s*(?:tablet|tablets|capsule|capsules|puff|puffs|spray|sprays|ml|mL|unit|units))\b", tail, re.I)
        orders.append({
            "medicine_name": medicine.strip(),
            "strength": strength,
            "dosage": dose_match.group(1) if dose_match else None,
            "route": route,
            "frequency": f"{freq_match.group(1)} {freq_match.group(2)}" if freq_match else None,
            "duration": duration,
            "quantity": None,
        })
    return orders


def generate_drafts(db: Session, transcript: Transcript, consultation: Consultation, *, regenerate: bool = False) -> DraftGenerationResponse:
    """Create one linked SOAP and prescription draft per transcript, safely retryable."""
    note = None if regenerate else db.query(ClinicalNote).filter(ClinicalNote.source_transcript_id == transcript.id).order_by(ClinicalNote.id.desc()).first()
    rx = None if regenerate else db.query(Prescription).filter(Prescription.source_transcript_id == transcript.id).order_by(Prescription.id.desc()).first()
    text = transcript.transcript_text
    sentences = _sentences(text)
    subjective = [s for s in sentences if re.search(r"\b(patient|reports?|states?|says|complains?|denies|describes|experiences)\b", s, re.I)]
    vitals = []
    for label, pattern in (
        ("Blood pressure", r"\b(?:bp|blood pressure)\s*[:=]?\s*(\d{2,3}\s*/\s*\d{2,3})\b"),
        ("Pulse", r"\b(?:pulse|heart rate|hr)\s*[:=]?\s*(\d{2,3})\s*(?:bpm)?\b"),
        ("Temperature", r"\b(?:temperature|temp)\s*[:=]?\s*(\d{2,3}(?:\.\d+)?)\s*(?:°\s*)?([fc])?\b"),
        ("Oxygen saturation", r"\b(?:spo2|oxygen saturation)\s*[:=]?\s*(\d{1,3})\s*%?\b"),
    ):
        found = re.search(pattern, text, re.I)
        if found:
            vitals.append(f"{label}: {' '.join(v for v in found.groups() if v)}")
    patient_context = []
    if consultation.patient.medical_history:
        patient_context.append(f"Medical history (patient record): {consultation.patient.medical_history}")
    if consultation.patient.allergies:
        patient_context.append(f"Allergies (patient record): {consultation.patient.allergies}")
    if note is None:
        note = ClinicalNote(
            consultation_id=consultation.id,
            doctor_id=consultation.doctor_id,
            source_transcript_id=transcript.id,
            subjective="\n".join(subjective + patient_context) or "Not documented",
            objective="; ".join(vitals) or "Not documented",
            assessment=_explicit_section(text, "assessment") or "Not documented",
            plan=_explicit_section(text, "plan") or "Not documented",
            status=ClinicalNoteStatus.DRAFT,
        )
        db.add(note)
        db.flush()
    orders = _medication_orders(text)
    if rx is None:
        rx = Prescription(
            consultation_id=consultation.id,
            doctor_id=consultation.doctor_id,
            patient_id=consultation.patient_id,
            source_transcript_id=transcript.id,
            status=PrescriptionStatus.DRAFT,
            instructions="Draft extracted from explicit doctor orders; verify all fields before approval." if orders else "No explicit medication order found. Please enter or verify medication details.",
        )
        db.add(rx)
        db.flush()
        for order in orders:
            missing = [field for field in ("dosage", "frequency", "duration", "route", "strength", "quantity") if not order[field]]
            db.add(PrescriptionItem(
                prescription_id=rx.id,
                medicine_name=order["medicine_name"],
                strength=order["strength"],
                dosage=order["dosage"] or "Not documented",
                frequency=order["frequency"] or "Not documented",
                duration=order["duration"],
                route=order["route"],
                quantity=order["quantity"],
                additional_instructions=("Missing information: " + ", ".join(missing)) if missing else None,
            ))
    db.commit()
    db.refresh(note)
    db.refresh(rx)
    return DraftGenerationResponse(
        transcript_id=transcript.id,
        generation_status="completed",
        clinical_note=note,
        prescription=rx,
        message="Drafts are saved for doctor review. No diagnosis or medication instructions were inferred.",
    )
