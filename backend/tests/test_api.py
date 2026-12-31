"""Comprehensive API tests using pytest and FastAPI TestClient.

Runs against an isolated in-memory SQLite database with foreign keys enabled
so tests never modify PostgreSQL production/development data.
"""

import os
from pathlib import Path

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

# Ensure JWT secret is configured for test runs even without .env
os.environ.setdefault("JWT_SECRET_KEY", "test-only-secret-key-for-automated-pytest-suite-123456")

from app.database import Base, get_db
from app.main import app
from app.models.audit_log import AuditLog
from app.models.user import User, UserRole
from app.utils.security import hash_password


@pytest.fixture()
def test_context():
    """Provide an isolated TestClient and database session per test."""
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    @event.listens_for(engine, "connect")
    def _enable_fk(dbapi_connection, _connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def _override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as client:
        yield client, TestingSessionLocal

    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)
    engine.dispose()


def _register_and_login(client: TestClient, full_name: str, email: str, password: str = "StrongPass123!"):
    reg = client.post(
        "/api/auth/register",
        json={"full_name": full_name, "email": email, "password": password},
    )
    assert reg.status_code == 201, reg.text
    login = client.post("/api/auth/login", json={"email": email, "password": password})
    assert login.status_code == 200, login.text
    data = login.json()
    headers = {"Authorization": f"Bearer {data['access_token']}"}
    return data["user"], headers


def test_register_login_and_current_user(test_context):
    client, _ = test_context

    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Dr. Test One",
            "email": "dr.one@example.com",
            "password": "StrongPass123!",
        },
    )
    assert reg.status_code == 201
    user_data = reg.json()
    assert user_data["role"] == "doctor"
    assert "hashed_password" not in user_data

    # Duplicate email rejected
    dup = client.post(
        "/api/auth/register",
        json={
            "full_name": "Dr. Test Dup",
            "email": "dr.one@example.com",
            "password": "StrongPass123!",
        },
    )
    assert dup.status_code == 409

    # Valid login
    login = client.post(
        "/api/auth/login",
        json={"email": "dr.one@example.com", "password": "StrongPass123!"},
    )
    assert login.status_code == 200
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Current user endpoint
    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == "dr.one@example.com"

    # Swagger OAuth2 form login
    form_login = client.post(
        "/api/auth/token",
        data={"username": "dr.one@example.com", "password": "StrongPass123!"},
    )
    assert form_login.status_code == 200
    assert form_login.json()["token_type"] == "bearer"

    # Logout audit event
    logout = client.post("/api/auth/logout", headers=headers)
    assert logout.status_code == 200


def test_health_endpoints(test_context):
    client, _ = test_context
    assert client.get("/api/health").json()["status"] == "healthy"
    database_health = client.get("/api/health/db")
    assert database_health.status_code == 200
    assert database_health.json() == {"status": "healthy", "database": "connected"}


def test_invalid_login_and_protected_routes(test_context):
    client, _ = test_context

    # Protected route without token
    assert client.get("/api/patients").status_code == 401
    assert client.get("/api/dashboard/summary").status_code == 401
    assert client.get("/api/auth/me").status_code == 401

    # Invalid login
    _register_and_login(client, "Dr. Valid", "valid@example.com")
    bad = client.post(
        "/api/auth/login",
        json={"email": "valid@example.com", "password": "WrongPassword"},
    )
    assert bad.status_code == 401


def test_admin_only_user_management(test_context):
    client, session_factory = test_context
    _, doctor_headers = _register_and_login(client, "Dr. Regular", "regular@example.com")
    assert client.get("/api/users", headers=doctor_headers).status_code == 403

    # Seed an admin directly in the isolated test DB
    db = session_factory()
    admin = User(
        full_name="System Admin",
        email="admin@example.com",
        hashed_password=hash_password("AdminPass123!"),
        role=UserRole.ADMIN,
        is_active=True,
    )
    db.add(admin)
    db.commit()
    db.close()

    admin_login = client.post(
        "/api/auth/login",
        json={"email": "admin@example.com", "password": "AdminPass123!"},
    )
    admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}
    users_resp = client.get("/api/users", headers=admin_headers)
    assert users_resp.status_code == 200
    assert len(users_resp.json()) == 2


def test_patient_crud_and_safe_deletion(test_context):
    client, _ = test_context
    doctor, headers = _register_and_login(client, "Dr. Patient", "dr.patient@example.com")

    create_resp = client.post(
        "/api/patients",
        headers=headers,
        json={
            "full_name": "Jane Test",
            "date_of_birth": "1990-05-14",
            "gender": "Female",
            "phone": "555-0100",
            "email": "jane.test@example.com",
            "allergies": "Penicillin",
        },
    )
    assert create_resp.status_code == 201
    patient_id = create_resp.json()["id"]

    # Search & pagination
    list_resp = client.get("/api/patients?search=Jane&skip=0&limit=10", headers=headers)
    assert list_resp.status_code == 200
    assert list_resp.json()["total"] == 1

    # Update
    upd = client.put(
        f"/api/patients/{patient_id}",
        headers=headers,
        json={"phone": "555-0199"},
    )
    assert upd.status_code == 200
    assert upd.json()["phone"] == "555-0199"

    # Link a consultation, then ensure safe deletion blocks deleting patient
    con = client.post(
        "/api/consultations",
        headers=headers,
        json={
            "patient_id": patient_id,
            "doctor_id": doctor["id"],
            "chief_complaint": "Fever",
        },
    )
    assert con.status_code == 201
    del_blocked = client.delete(f"/api/patients/{patient_id}", headers=headers)
    assert del_blocked.status_code == 409

    # Unlinked patient can be safely deleted
    p2 = client.post(
        "/api/patients",
        headers=headers,
        json={
            "full_name": "Temp Patient",
            "date_of_birth": "1995-01-01",
            "gender": "Male",
            "phone": "555-0200",
        },
    )
    del_ok = client.delete(f"/api/patients/{p2.json()['id']}", headers=headers)
    assert del_ok.status_code == 200


def test_consultation_crud_and_authorization_isolation(test_context):
    client, _ = test_context
    doc1, h1 = _register_and_login(client, "Dr. One", "doc1@example.com")
    _, h2 = _register_and_login(client, "Dr. Two", "doc2@example.com")

    p = client.post(
        "/api/patients",
        headers=h1,
        json={
            "full_name": "Alex Demo",
            "date_of_birth": "1985-03-10",
            "gender": "Male",
            "phone": "555-0300",
        },
    ).json()

    con = client.post(
        "/api/consultations",
        headers=h1,
        json={
            "patient_id": p["id"],
            "doctor_id": doc1["id"],
            "chief_complaint": "Persistent cough",
        },
    )
    assert con.status_code == 201
    con_id = con.json()["id"]

    # Another doctor cannot read or modify doc1's consultation
    assert client.get(f"/api/consultations/{con_id}", headers=h2).status_code == 403
    assert (
        client.patch(
            f"/api/consultations/{con_id}/status",
            headers=h2,
            json={"status": "in_progress"},
        ).status_code
        == 403
    )

    # Valid transitions: created -> in_progress -> completed
    s1 = client.patch(
        f"/api/consultations/{con_id}/status",
        headers=h1,
        json={"status": "in_progress"},
    )
    assert s1.status_code == 200
    assert s1.json()["status"] == "in_progress"

    s2 = client.patch(
        f"/api/consultations/{con_id}/status",
        headers=h1,
        json={"status": "completed"},
    )
    assert s2.status_code == 200

    # Invalid backward transition completed -> created rejected
    bad_transition = client.patch(
        f"/api/consultations/{con_id}/status",
        headers=h1,
        json={"status": "created"},
    )
    assert bad_transition.status_code == 400


def test_clinical_notes_and_prescriptions_approval_workflow(test_context):
    client, session_factory = test_context
    doc, headers = _register_and_login(client, "Dr. Clinical", "clinical@example.com")
    _, other_headers = _register_and_login(client, "Dr. Other", "other@example.com")

    p = client.post(
        "/api/patients",
        headers=headers,
        json={
            "full_name": "Sam Sample",
            "date_of_birth": "1992-07-22",
            "gender": "Other",
            "phone": "555-0400",
        },
    ).json()
    con = client.post(
        "/api/consultations",
        headers=headers,
        json={
            "patient_id": p["id"],
            "doctor_id": doc["id"],
            "chief_complaint": "Headache",
        },
    ).json()

    # Clinical note draft -> update -> approve -> immutable
    note = client.post(
        "/api/clinical-notes",
        headers=headers,
        json={
            "consultation_id": con["id"],
            "doctor_id": doc["id"],
            "subjective": "Initial subjective",
            "objective": "Initial objective",
            "assessment": "Initial assessment",
            "plan": "Initial plan",
        },
    )
    assert note.status_code == 201
    note_id = note.json()["id"]
    assert note.json()["status"] == "draft"
    assert note.json()["approved_at"] is None

    # Unauthorized doctor cannot approve or edit
    assert client.post(f"/api/clinical-notes/{note_id}/approve", headers=other_headers).status_code == 403

    upd_note = client.put(
        f"/api/clinical-notes/{note_id}",
        headers=headers,
        json={"plan": "Updated draft plan"},
    )
    assert upd_note.status_code == 200

    approved_note = client.post(f"/api/clinical-notes/{note_id}/approve", headers=headers)
    assert approved_note.status_code == 200
    assert approved_note.json()["status"] == "approved"
    assert approved_note.json()["approved_at"] is not None

    # Approved note cannot be silently overwritten
    locked_note = client.put(
        f"/api/clinical-notes/{note_id}",
        headers=headers,
        json={"plan": "Should fail"},
    )
    assert locked_note.status_code == 409

    # Prescription draft -> add item -> update item -> approve -> immutable -> cancel
    rx = client.post(
        "/api/prescriptions",
        headers=headers,
        json={
            "consultation_id": con["id"],
            "doctor_id": doc["id"],
            "patient_id": p["id"],
            "instructions": "Take as directed",
            "items": [
                {
                    "medicine_name": "Cetirizine",
                    "strength": "10mg",
                    "dosage": "1 tablet",
                    "frequency": "Once daily",
                    "duration": "5 days",
                    "route": "Oral",
                }
            ],
        },
    )
    assert rx.status_code == 201
    rx_id = rx.json()["id"]
    assert len(rx.json()["items"]) == 1

    new_item = client.post(
        f"/api/prescriptions/{rx_id}/items",
        headers=headers,
        json={
            "medicine_name": "Saline Spray",
            "dosage": "2 sprays",
            "frequency": "Twice daily",
        },
    )
    assert new_item.status_code == 201
    item_id = new_item.json()["id"]

    upd_item = client.put(
        f"/api/prescriptions/{rx_id}/items/{item_id}",
        headers=headers,
        json={"duration": "7 days"},
    )
    assert upd_item.status_code == 200
    assert upd_item.json()["duration"] == "7 days"

    approved_rx = client.post(f"/api/prescriptions/{rx_id}/approve", headers=headers)
    assert approved_rx.status_code == 200
    assert approved_rx.json()["status"] == "approved"
    pdf = client.get(f"/api/prescriptions/{rx_id}/pdf", headers=headers)
    assert pdf.status_code == 200
    assert pdf.headers["content-type"] == "application/pdf"
    assert pdf.content.startswith(b"%PDF")

    # Cannot modify approved prescription
    assert (
        client.put(
            f"/api/prescriptions/{rx_id}",
            headers=headers,
            json={"instructions": "Overwrite"},
        ).status_code
        == 409
    )

    # Dashboard summary reflects real DB stats
    summary = client.get("/api/dashboard/summary", headers=headers)
    assert summary.status_code == 200
    s = summary.json()
    assert s["total_patients"] == 1
    assert s["total_consultations"] == 1
    assert s["notes_pending_approval"] == 0
    assert s["approved_prescriptions_count"] == 1

    # Recording and transcript metadata endpoints enforce consultation ownership
    rec = client.post(
        "/api/recordings",
        headers=headers,
        json={
            "consultation_id": con["id"],
            "file_path": "private_storage/audio/test.wav",
            "file_name": "test.wav",
            "file_size": 1024,
        },
    )
    assert rec.status_code == 201
    assert client.get(f"/api/recordings/{rec.json()['id']}", headers=other_headers).status_code == 403

    tr = client.post(
        "/api/transcripts",
        headers=headers,
        json={
            "consultation_id": con["id"],
            "recording_id": rec.json()["id"],
            "transcript_text": "Sample placeholder transcript.",
            "language": "en",
        },
    )
    assert tr.status_code == 201
    assert client.get(f"/api/transcripts/{tr.json()['id']}", headers=other_headers).status_code == 403

    # Cancel prescription preserves record
    cancelled_rx = client.post(f"/api/prescriptions/{rx_id}/cancel", headers=headers)
    assert cancelled_rx.status_code == 200
    assert cancelled_rx.json()["status"] == "cancelled"

    # Verify audit logs were written
    db = session_factory()
    actions = {row.action for row in db.query(AuditLog).all()}
    db.close()
    assert "USER_LOGIN" in actions
    assert "PATIENT_CREATED" in actions
    assert "CONSULTATION_CREATED" in actions
    assert "CLINICAL_NOTE_APPROVED" in actions
    assert "PRESCRIPTION_APPROVED" in actions
    assert "PRESCRIPTION_CANCELLED" in actions


def test_invalid_request_validation(test_context):
    client, _ = test_context
    _, headers = _register_and_login(client, "Dr. Validate", "validate@example.com")

    # Missing required patient fields returns 422
    bad_patient = client.post("/api/patients", headers=headers, json={"full_name": ""})
    assert bad_patient.status_code == 422

    # Short password rejected on registration
    bad_reg = client.post(
        "/api/auth/register",
        json={"full_name": "Short Pw", "email": "short@example.com", "password": "123"},
    )
    assert bad_reg.status_code == 422


def test_private_audio_upload_and_transcript_extraction(test_context, tmp_path, monkeypatch):
    """Exercise upload, private audio access control and literal SOAP extraction."""
    from app.routes import recordings as recording_routes, transcripts as transcript_routes

    monkeypatch.setenv("TRANSCRIPTION_PROVIDER", "local")

    client, _ = test_context
    doctor, headers = _register_and_login(client, "Dr. Audio", "audio@example.com")
    _, other_headers = _register_and_login(client, "Dr. Other", "other-audio@example.com")
    monkeypatch.setattr(recording_routes, "_AUDIO_ROOT", tmp_path.resolve())
    monkeypatch.setattr(recording_routes, "_MAX_AUDIO_BYTES", 32)

    patient = client.post(
        "/api/patients",
        headers=headers,
        json={"full_name": "Synthetic Patient", "date_of_birth": "1990-01-01", "gender": "Other", "phone": "555-0101"},
    ).json()
    consultation = client.post(
        "/api/consultations",
        headers=headers,
        json={"patient_id": patient["id"], "doctor_id": doctor["id"], "chief_complaint": "Cough"},
    ).json()

    upload = client.post(
        "/api/recordings/upload",
        headers=headers,
        data={"consultation_id": consultation["id"]},
        files={"file": ("visit.webm", b"synthetic audio bytes", "audio/webm")},
    )
    assert upload.status_code == 201, upload.text
    recording_id = upload.json()["id"]
    assert client.get(f"/api/recordings/{recording_id}/audio", headers=headers).content == b"synthetic audio bytes"
    assert client.get(f"/api/recordings/{recording_id}/audio", headers=other_headers).status_code == 403

    def fake_transcribe(audio_path):
        path = Path(audio_path).resolve()
        assert tmp_path.resolve() in path.parents
        assert path.is_file()
        return "Patient reports a cough.", "en"

    monkeypatch.setattr(transcript_routes, "transcribe_audio_locally", fake_transcribe)
    transcribed = client.post(f"/api/transcripts/from-recording/{recording_id}", headers=headers)
    assert transcribed.status_code == 201, transcribed.text
    assert transcribed.json()["language"] == "en"
    automatic_note = client.get(f"/api/clinical-notes?consultation_id={consultation['id']}", headers=headers)
    automatic_rx = client.get(f"/api/prescriptions?consultation_id={consultation['id']}", headers=headers)
    assert len(automatic_note.json()) == 1
    assert automatic_note.json()[0]["source_transcript_id"] == transcribed.json()["id"]
    assert len(automatic_rx.json()) == 1
    assert automatic_rx.json()[0]["items"] == []
    assert client.post(f"/api/transcripts/from-recording/{recording_id}", headers=headers).json()["id"] == transcribed.json()["id"]
    assert client.post(f"/api/transcripts/from-recording/{recording_id}", headers=other_headers).status_code == 403

    too_large = client.post(
        "/api/recordings/upload",
        headers=headers,
        data={"consultation_id": consultation["id"]},
        files={"file": ("oversize.webm", b"x" * 33, "audio/webm")},
    )
    assert too_large.status_code == 413

    transcript = client.post(
        "/api/transcripts",
        headers=headers,
        json={
            "consultation_id": consultation["id"],
            "recording_id": recording_id,
            "transcript_text": "Patient reports cough. Blood pressure 120/80, pulse 72.\nAssessment: cough.\nPlan: follow up.",
        },
    )
    assert transcript.status_code == 201, transcript.text
    extracted = client.post(f"/api/transcripts/{transcript.json()['id']}/extract", headers=headers)
    assert extracted.status_code == 200, extracted.text
    assert "cough" in extracted.json()["clinical_note"]["subjective"].lower()
    assert "Blood pressure: 120/80" in extracted.json()["clinical_note"]["objective"]
    assert extracted.json()["generation_status"] == "completed"
    assert extracted.json()["clinical_note"]["source_transcript_id"] == transcript.json()["id"]
    assert extracted.json()["prescription"]["items"] == []
    assert "No explicit medication order found" in extracted.json()["prescription"]["instructions"]
    retry = client.post(f"/api/transcripts/{transcript.json()['id']}/extract", headers=headers)
    assert retry.json()["clinical_note"]["id"] == extracted.json()["clinical_note"]["id"]
    assert retry.json()["prescription"]["id"] == extracted.json()["prescription"]["id"]
    first_source_note_id = extracted.json()["clinical_note"]["id"]
    regenerated = client.post(f"/api/transcripts/{transcript.json()['id']}/regenerate", headers=headers)
    assert regenerated.status_code == 200, regenerated.text
    assert regenerated.json()["clinical_note"]["id"] != first_source_note_id
    preserved = client.get(f"/api/clinical-notes/{first_source_note_id}", headers=headers)
    assert preserved.status_code == 200
    assert client.post(f"/api/transcripts/{transcript.json()['id']}/extract", headers=other_headers).status_code == 403

    explicit_transcript = client.post(
        "/api/transcripts",
        headers=headers,
        json={
            "consultation_id": consultation["id"],
            "transcript_text": "Patient reports sore throat.\nPlan: Start amoxicillin 500 mg oral twice daily for 7 days.",
            "language": "en",
        },
    ).json()
    explicit_drafts = client.post(f"/api/transcripts/{explicit_transcript['id']}/extract", headers=headers)
    assert explicit_drafts.status_code == 200, explicit_drafts.text
    explicit_items = explicit_drafts.json()["prescription"]["items"]
    assert len(explicit_items) == 1
    assert explicit_items[0]["medicine_name"].lower() == "amoxicillin"
    assert explicit_items[0]["strength"] == "500 mg"
    assert "dosage" in explicit_items[0]["additional_instructions"]
    assert explicit_items[0]["frequency"] == "twice daily"

    draft_note = client.post(
        "/api/clinical-notes",
        headers=headers,
        json={
            "consultation_id": consultation["id"],
            "doctor_id": doctor["id"],
            "subjective": extracted.json()["clinical_note"]["subjective"],
            "objective": extracted.json()["clinical_note"]["objective"],
            "assessment": extracted.json()["clinical_note"]["assessment"],
            "plan": extracted.json()["clinical_note"]["plan"],
        },
    )
    assert draft_note.status_code == 201, draft_note.text
    assert client.post(f"/api/clinical-notes/{draft_note.json()['id']}/approve", headers=headers).status_code == 200

    rx = client.post(
        "/api/prescriptions",
        headers=headers,
        json={
            "consultation_id": consultation["id"],
            "doctor_id": doctor["id"],
            "patient_id": patient["id"],
            "instructions": "Synthetic test only",
            "items": [{"medicine_name": "Sample Medicine", "dosage": "1 unit", "frequency": "As directed"}],
        },
    )
    assert rx.status_code == 201, rx.text
    approved_rx = client.post(f"/api/prescriptions/{rx.json()['id']}/approve", headers=headers)
    assert approved_rx.status_code == 200
    rx_pdf = client.get(f"/api/prescriptions/{rx.json()['id']}/pdf", headers=headers)
    assert rx_pdf.status_code == 200 and rx_pdf.content.startswith(b"%PDF")
