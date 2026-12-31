"""Basic tests for database models, schemas, relationships, and constraints."""

from datetime import date, datetime, timezone
import unittest

from sqlalchemy import create_engine, event
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import sessionmaker

from app.database import Base
from app.models import (
    AuditLog,
    AudioRecording,
    ClinicalNote,
    ClinicalNoteStatus,
    Consultation,
    ConsultationStatus,
    Patient,
    Prescription,
    PrescriptionItem,
    PrescriptionStatus,
    Transcript,
    User,
    UserRole,
)
from app.schemas import UserResponse


EXPECTED_TABLES = {
    "users",
    "patients",
    "consultations",
    "audio_recordings",
    "transcripts",
    "clinical_notes",
    "prescriptions",
    "prescription_items",
    "audit_logs",
}


class TestDatabaseModelsAndConstraints(unittest.TestCase):
    """Verify models, relationships, and foreign key rules on an isolated in-memory DB."""

    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:")

        # Enable SQLite foreign key enforcement so FK and RESTRICT rules behave like PostgreSQL
        @event.listens_for(self.engine, "connect")
        def _set_sqlite_pragma(dbapi_connection, _connection_record):
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

        Base.metadata.create_all(bind=self.engine)
        self.Session = sessionmaker(bind=self.engine, autocommit=False, autoflush=False)
        self.db = self.Session()

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    def test_all_expected_tables_registered(self):
        """Ensure SQLAlchemy metadata contains all 9 required tables."""
        self.assertEqual(set(Base.metadata.tables.keys()), EXPECTED_TABLES)

    def test_user_response_excludes_hashed_password(self):
        """Ensure UserResponse never exposes hashed_password."""
        user = User(
            full_name="Dr. Test",
            email="doctor.test@example.com",
            hashed_password="hashed_value_placeholder",
            role=UserRole.DOCTOR,
            is_active=True,
        )
        self.db.add(user)
        self.db.commit()
        self.db.refresh(user)

        schema_obj = UserResponse.model_validate(user)
        dumped = schema_obj.model_dump()
        self.assertNotIn("hashed_password", dumped)
        self.assertEqual(dumped["email"], "doctor.test@example.com")

    def test_insert_retrieve_and_relationships(self):
        """Verify inserting, retrieving, and navigating relationships across all tables."""
        doctor = User(
            full_name="Dr. Alice Smith",
            email="alice.smith@example.com",
            hashed_password="hashed_password_placeholder",
            role=UserRole.DOCTOR,
        )
        patient = Patient(
            full_name="John Doe",
            date_of_birth=date(1990, 5, 14),
            gender="Male",
            phone="555-0100",
            allergies="Penicillin",
        )
        self.db.add_all([doctor, patient])
        self.db.flush()

        consultation = Consultation(
            patient_id=patient.id,
            doctor_id=doctor.id,
            chief_complaint="Persistent cough",
            status=ConsultationStatus.IN_PROGRESS,
        )
        self.db.add(consultation)
        self.db.flush()

        recording = AudioRecording(
            consultation_id=consultation.id,
            file_path="private_storage/audio/sample.wav",
            file_name="sample.wav",
            duration_seconds=120.5,
            file_size=1024000,
            recording_status="uploaded",
        )
        self.db.add(recording)
        self.db.flush()

        transcript = Transcript(
            consultation_id=consultation.id,
            recording_id=recording.id,
            transcript_text="Patient reports cough for five days.",
            language="en",
            transcription_status="completed",
        )
        note = ClinicalNote(
            consultation_id=consultation.id,
            doctor_id=doctor.id,
            subjective="Cough for 5 days.",
            objective="Clear lungs.",
            assessment="Acute bronchitis.",
            plan="Rest and fluids.",
            status=ClinicalNoteStatus.DRAFT,
        )
        prescription = Prescription(
            consultation_id=consultation.id,
            doctor_id=doctor.id,
            patient_id=patient.id,
            status=PrescriptionStatus.DRAFT,
            instructions="Follow up in 7 days.",
        )
        self.db.add_all([transcript, note, prescription])
        self.db.flush()

        item = PrescriptionItem(
            prescription_id=prescription.id,
            medicine_name="Cetirizine",
            strength="10mg",
            dosage="1 tablet",
            frequency="Once daily",
            duration="5 days",
            route="Oral",
            quantity="5 tablets",
        )
        audit = AuditLog(
            user_id=doctor.id,
            action="CREATE",
            entity_type="consultation",
            entity_id=consultation.id,
            details="Created consultation record.",
        )
        self.db.add_all([item, audit])
        self.db.commit()

        # Verify relationships
        self.assertEqual(len(doctor.consultations), 1)
        self.assertEqual(len(patient.consultations), 1)
        self.assertEqual(len(consultation.recordings), 1)
        self.assertEqual(len(consultation.transcripts), 1)
        self.assertEqual(len(consultation.clinical_notes), 1)
        self.assertEqual(len(consultation.prescriptions), 1)
        self.assertEqual(len(prescription.items), 1)
        self.assertEqual(len(doctor.audit_logs), 1)
        self.assertIsNone(note.approved_at)
        self.assertEqual(note.status, ClinicalNoteStatus.DRAFT)

    def test_foreign_key_constraint_blocks_invalid_consultation(self):
        """Ensure inserting a consultation with missing FK fails."""
        bad_consultation = Consultation(
            patient_id=9999,
            doctor_id=9999,
            chief_complaint="Invalid FK test",
        )
        self.db.add(bad_consultation)
        with self.assertRaises(IntegrityError):
            self.db.commit()
        self.db.rollback()

    def test_restrict_prevents_accidental_medical_record_deletion(self):
        """Ensure deleting a patient with existing consultations is blocked (RESTRICT)."""
        doctor = User(
            full_name="Dr. Bob",
            email="bob@example.com",
            hashed_password="hashed_value",
            role=UserRole.DOCTOR,
        )
        patient = Patient(
            full_name="Jane Roe",
            date_of_birth=date(1985, 3, 20),
            gender="Female",
            phone="555-0199",
        )
        self.db.add_all([doctor, patient])
        self.db.flush()

        consultation = Consultation(
            patient_id=patient.id,
            doctor_id=doctor.id,
            chief_complaint="Headache",
        )
        self.db.add(consultation)
        self.db.commit()

        self.db.delete(patient)
        with self.assertRaises(IntegrityError):
            self.db.commit()
        self.db.rollback()


if __name__ == "__main__":
    unittest.main()
