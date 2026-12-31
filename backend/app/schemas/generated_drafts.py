"""Validated result returned after transcript based draft generation."""

from pydantic import BaseModel, ConfigDict

from app.schemas.clinical_note import ClinicalNoteResponse
from app.schemas.prescription import PrescriptionResponse


class DraftGenerationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    transcript_id: int
    generation_status: str
    clinical_note: ClinicalNoteResponse
    prescription: PrescriptionResponse
    message: str
