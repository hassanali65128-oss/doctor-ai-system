# MedNote AI: End-to-End Walkthrough

This guide explains what happens from sign-in through a reviewed note and prescription, where each step appears in the UI, and which code handles it. It describes the current implementation, including the parts that are manual or only visible during the current page session.

## 1. Big picture

The browser renders React pages. A page calls a small service module, which sends an HTTP request through one shared Axios client. FastAPI checks the request and authenticated doctor, the route calls SQLAlchemy, and PostgreSQL stores the record. For recording, the audio file itself is stored on the backend filesystem; PostgreSQL stores only its metadata and private storage name.

```mermaid
flowchart LR
  Doctor[Doctor in browser] --> UI[React page and component]
  UI --> Service[Frontend service]
  Service --> API[Axios client with Bearer token]
  API --> Route[FastAPI route]
  Route --> Auth[JWT and ownership checks]
  Auth --> DB[(PostgreSQL)]
  Route --> Files[(Private audio folder)]
  Route --> Gemini[Gemini Transcribe 1]
  Route --> UI
```

### Main code areas

| Area | What it does |
| --- | --- |
| `frontend/src/App.jsx` | Declares browser routes and protects signed-in pages. |
| `frontend/src/pages/` | Full page screens: Dashboard, Patients, Consultations, Clinical Notes, Prescriptions and Settings. |
| `frontend/src/components/` | Shared layout, buttons, forms, tables, modals, and the consultation recording workflow. |
| `frontend/src/services/` | HTTP calls for each API area. These use the shared client in `services/api.js`. |
| `frontend/src/context/AuthContext.jsx` | Loads the signed-in user, provides login/register/logout actions, and reacts to expired sessions. |
| `backend/app/main.py` | Creates the FastAPI app, configures CORS and registers route modules. |
| `backend/app/routes/` | HTTP endpoints and request-level access checks. |
| `backend/app/schemas/` | Pydantic input/output validation. |
| `backend/app/models/` | SQLAlchemy database tables and relationships. |
| `backend/app/services/` | Business operations such as auth, patient/consultation handling, audit logging and Gemini transcription. |
| `backend/app/database.py` | Reads `DATABASE_URL`, creates the engine and provides request-scoped DB sessions. |
| `backend/alembic/` | Database migration history. `alembic upgrade head` applies the schema. |
| `backend/tests/` | API and database tests. The automated API tests use isolated in-memory SQLite, not the configured PostgreSQL database. |

## 2. Sign in and account creation

**Where in the UI:** Open the app at `http://localhost:5173`. On the login screen, choose **Sign In** or **Register Doctor**.

**What happens:** Registration sends the doctor's name, email and password to `POST /api/auth/register`. The backend hashes the password with bcrypt and creates a doctor-role user. The UI then calls the login endpoint. Login returns a short-lived JWT plus the safe user profile. The shared Axios client stores the token under `mednote_access_token` in browser local storage and adds `Authorization: Bearer ...` to later requests.

When the app reloads, `AuthContext` calls `GET /api/auth/me` to validate the stored token and restore the profile. If the API returns 401, the client clears the token and returns the user to the sign-in flow. Sign Out calls the backend logout endpoint for audit logging and clears the browser session.

**Related code:** `pages/Login.jsx`, `context/AuthContext.jsx`, `services/authService.js`, `services/api.js`, `backend/app/routes/auth.py`, `backend/app/services/auth_service.py`, `backend/app/utils/security.py`.

## 3. Dashboard

**Where in the UI:** The first page after sign-in and the first item in the left sidebar.

**What to look for:** Welcome text, dashboard counts, recent consultations and activity, plus **New Consultation**. The counts come from `GET /api/dashboard/summary`; they are read from the database, not the demo-data module. The **View** action on a recent consultation opens the Consultations screen with that row selected. The **New Consultation** action opens the same consultation form available on the Consultations page.

The dashboard summary includes patient/consultation counts, notes awaiting approval, approved prescription count, recent consultations and audit activity. The endpoint scopes most information to the signed-in doctor; admins can see global consultation-related summaries.

**Related code:** `pages/Dashboard.jsx`, `services/dashboardService.js`, `backend/app/routes/dashboard.py`.

The green **Connected to API** message in the sidebar is currently static presentation text, not a live health probe. To verify service/database connectivity, use `/api/health` and `/api/health/db` or check that the page's API request succeeds.

## 4. Patient directory

**Where in the UI:** Left sidebar → **Patients**.

**What to do:** Use **Add Patient** to create a patient with a name, date of birth, gender and phone; email, address, allergies and medical history can also be supplied. Use the search box to filter by ID, name, phone or email. Row actions open the edit form or request deletion.

The page calls the patient list API and displays the returned records. Create, update and delete requests are validated by FastAPI and committed to PostgreSQL. Deletion is blocked if a patient has linked medical records, so the app does not casually erase records that are referenced by consultations or prescriptions.

**Related code:** `pages/Patients.jsx`, `components/forms/PatientForm.jsx`, `services/patientService.js`, `backend/app/routes/patients.py`, `backend/app/services/patient_service.py`, `backend/app/models/patient.py`.

## 5. Consultations

**Where in the UI:** Left sidebar → **Consultations**. Use **New Consultation**, choose an existing patient and enter a chief complaint. Use the search/status controls to filter the table. Click **View** on a row to open its detail modal.

The consultation stores its patient, assigned doctor, date, chief complaint and status. New consultations start as `created`. In the detail modal, **Mark In Progress** moves it into `in_progress`; **Mark Completed** moves it to `completed`. Completed consultations no longer show the status action buttons. The API also checks ownership before returning or changing a consultation.

**Related code:** `pages/Consultations.jsx`, `components/forms/ConsultationForm.jsx`, `services/consultationService.js`, `backend/app/routes/consultations.py`, `backend/app/services/consultation_service.py`, `backend/app/models/consultation.py`.

## 6. Record and upload audio

**Where in the UI:** Consultations → a row's **View** button → **Recording and note draft** section.

1. Click **Record** and grant microphone permission. The browser uses `MediaRecorder` to capture audio locally.
2. Use **Pause** and **Resume** as needed. The timer advances while recording is active.
3. Click **Stop**. This finishes a browser-side audio blob; it has not yet been saved to the server.
4. Click **Upload audio**. The UI sends multipart form data to `POST /api/recordings/upload`.

The backend verifies that the signed-in doctor can access the consultation, checks the audio file extension and applies the configured size limit (`MAX_AUDIO_UPLOAD_MB`, default 25 MB). The file is written under `backend/private_storage/audio/` (or `AUDIO_STORAGE_DIR`), outside the frontend's public directory. PostgreSQL stores the consultation ID, original file name, size, status and an opaque storage name. The file download route checks consultation ownership and ensures the resolved path stays inside the private audio directory.

The microphone requires a supported browser and a secure context. `localhost` is treated as a secure context by common browsers. Permission denial and upload errors are shown in this section.

**Related code:** `components/consultations/RecordingWorkflow.jsx`, `services/recordingService.js`, `backend/app/routes/recordings.py`, `backend/app/models/recording.py`.

## 7. Transcribe locally

**Where in the UI:** After upload succeeds, click **Transcribe audio** in the same consultation modal.

The client calls `POST /api/transcripts/from-recording/{recording_id}`. The route checks consultation ownership, then uses Gemini Transcribe 1 by default. It uploads the audio to Google's Files API, requests verbatim transcription with automatic language detection, deletes the temporary upload, and saves transcript text and detected language where returned. The local faster-whisper path remains available with `TRANSCRIPTION_PROVIDER=local`. The Axios request has no short timeout because transcription is a remote operation.

Gemini needs internet access and a valid `GEMINI_API_KEY`. A rejected key or quota issue returns a clear error in the UI. The local faster-whisper provider remains selectable through `TRANSCRIPTION_PROVIDER=local`.

The transcript appears in the consultation modal immediately after creation. The backend also has list/get transcript endpoints. The current recording component does not reload earlier recordings/transcripts into the modal after a page refresh; use the current flow to create and work with a new recording in one visit. The saved transcript is still in PostgreSQL.

**Related code:** `components/consultations/RecordingWorkflow.jsx`, `services/recordingService.js`, `backend/app/routes/transcripts.py`, `backend/app/services/recording_service.py`, `backend/app/models/transcript.py`.

## 8. Prepare and save a SOAP draft

**Where in the UI:** Transcription automatically saves linked SOAP and prescription drafts. The amber panel previews the four SOAP fields and links to both review pages. You can regenerate drafts from the consultation panel or SOAP page; prior versions remain stored.

The extraction endpoint is `POST /api/transcripts/{transcript_id}/extract`; transcription also invokes it automatically. It is a deliberately conservative local text parser, not a medical language model. It:

- Copies sentences containing patient-report language or symptom terms into Subjective.
- Looks for explicit blood pressure, pulse, temperature and oxygen saturation values for Objective.
- Copies Assessment or Plan only when the transcript explicitly contains an `Assessment:` or `Plan:` label.
- Marks unavailable SOAP sections as `Not documented`. It does not infer a diagnosis or recommend treatment.

Generation saves the SOAP note and prescription draft with `draft` status and a source transcript link. It does not approve either. Repeated generation reuses existing versions; explicit regeneration creates a new version and preserves approved history. Only explicit doctor medication orders become prescription items; missing directions are flagged for review.

**Related code:** `backend/app/services/draft_generation.py`, transcript routes, `RecordingWorkflow.jsx`, and the clinical note/prescription pages.

## 9. Clinical Notes

**Where in the UI:** Left sidebar → **Clinical Notes**. The list shows note ID, patient, consultation, status and last-updated time. Choose **View** to open a note. **New Note Draft** creates one manually if you are not using transcript extraction.

In a draft detail view, choose Edit, change the SOAP fields and save. Choose **Approve** only after the note is reviewed; the UI asks for confirmation. Approval records a timestamp and the API rejects edits to approved notes with HTTP 409. To correct an approved note, the documented behavior is to create a new draft rather than silently overwrite the approved record.

SOAP field meanings:

- **Subjective:** What the patient reports.
- **Objective:** Measurements or observations explicitly present in the source.
- **Assessment:** Clinician's assessment, entered/reviewed by the clinician.
- **Plan:** Clinician's plan, entered/reviewed by the clinician.

**Related code:** `pages/ClinicalNotes.jsx`, `services/clinicalNoteService.js`, `backend/app/routes/clinical_notes.py`, `backend/app/models/clinical_note.py`.

## 10. Prescriptions

**Where in the UI:** Left sidebar → **Prescriptions**. Choose the create action, select a consultation and enter a medication item. Medicine name, dosage and frequency are required by the form; strength, route, duration, quantity and extra instructions can be added. The UI derives the patient from the selected consultation.

New prescriptions are drafts. Open a row to review the patient, consultation, instructions and medication items. Draft items can be updated. **Approve** asks for confirmation and locks the prescription from edits. **Cancel Rx** records cancellation instead of deleting the prescription. The backend enforces these state rules, so a client cannot bypass the draft/approved lifecycle with an update request.

Use **PDF** in the prescription detail header to download a printable PDF. A draft PDF is visibly marked **DRAFT - NOT APPROVED FOR DISPENSING**. An approved PDF carries the approval timestamp. The PDF route checks doctor ownership before generating output.

**Related code:** `pages/Prescriptions.jsx`, `services/prescriptionService.js`, `backend/app/routes/prescriptions.py`, `backend/app/models/prescription.py`.

## 11. Settings and sign out

**Where in the UI:** Left sidebar → **Settings**. The page displays the signed-in doctor's name, email, user ID and role. These are read-only. The security section explains JWT/bcrypt behavior. Preferences are a visual preview and are not saved as user settings. Note and prescription approval rules are enforced by backend routes regardless of this preview.

Use **Sign Out** at the bottom of the sidebar to call logout, clear the token and return to `/login`.

**Related code:** `pages/Settings.jsx`, `components/layout/Sidebar.jsx`, `context/AuthContext.jsx`.

## 12. Backend request and persistence details

### Request path

1. A page handler calls a frontend service (for example, `patientService.create`).
2. The service calls the shared Axios client in `services/api.js`.
3. The Axios request interceptor attaches the stored JWT. The response interceptor converts API errors into UI-readable messages and clears expired sessions.
4. FastAPI routes validate request bodies with Pydantic schemas and call dependencies such as `require_doctor_or_admin`.
5. A route/service queries or writes through the SQLAlchemy session from `get_db()`.
6. Successful writes commit and return a response schema. Important actions also append an audit log.

### Database records

| Table/model | What it represents |
| --- | --- |
| `users` | Doctor/admin identity, role, active state and password hash. |
| `patients` | Demographics and optional medical background. |
| `consultations` | A patient visit assigned to a doctor, complaint, date and status. |
| `audio_recordings` | Metadata and private file name for uploaded audio. Audio bytes are on disk, not in PostgreSQL. |
| `transcripts` | Transcript text, language, recording link and status. |
| `clinical_notes` | SOAP text, draft/approved state and approval time. |
| `prescriptions` / `prescription_items` | Prescription header and its medication rows, with draft/approved/cancelled state. |
| `audit_logs` | Auth and clinical record actions recorded by the API. |

The main relationship is `patient → consultation ← doctor`. A consultation can have recordings, transcripts, clinical notes and prescriptions. A prescription also refers to its patient and doctor.

### API route map

| Feature | API paths |
| --- | --- |
| Health | `GET /api/health`, `GET /api/health/db` |
| Auth | `POST /api/auth/register`, `/login`, `/token`, `/logout`; `GET /api/auth/me` |
| Dashboard | `GET /api/dashboard/summary` |
| Patients | `/api/patients` (list/create) and `/{patient_id}` (read/update/delete) |
| Consultations | `/api/consultations` (list/create), `/{consultation_id}` (read/update), `/{consultation_id}/status` |
| Audio | `POST /api/recordings/upload`; `/api/recordings` metadata/list; `GET /api/recordings/{id}/audio` |
| Transcripts | `POST /api/transcripts/from-recording/{recording_id}` (auto-generates drafts), `POST /api/transcripts/{id}/extract`, `POST /api/transcripts/{id}/regenerate`, plus list/create/read endpoints |
| Clinical notes | `/api/clinical-notes` list/create, `/{note_id}` read/update, `/{note_id}/approve` |
| Prescriptions | `/api/prescriptions` list/create, `/{id}` read/update, `/{id}/items` add/edit/delete, `/{id}/approve`, `/{id}/cancel`, `/{id}/pdf` |
| User administration | `/api/users` endpoints are admin-only. |

## 13. Statuses and where to see them

- Consultation: starts as `created`; the UI allows `created` → `in_progress` or directly to `completed`, then `in_progress` → `completed`. `completed` is terminal. Visible in the Consultations table and detail modal.
- Recording: `uploaded`; visible immediately after upload in the open consultation modal.
- Transcript: `completed`; visible below the recording controls in the open consultation modal.
- Clinical note: `draft` → `approved`; visible in the Clinical Notes table and note detail.
- Prescription: `draft` → `approved` or `cancelled`; visible in the Prescriptions table/detail and on the generated PDF.

## 14. Troubleshooting by symptom

| Symptom | Check |
| --- | --- |
| Login/register fails immediately | Confirm `JWT_SECRET_KEY` in `backend/.env` is a non-placeholder random value, and restart FastAPI after changing it. |
| Browser says it cannot connect to backend | Confirm Uvicorn is running on port 8000 and `frontend/.env` has the right `VITE_API_BASE_URL`; restart Vite after changing frontend env. |
| Database health is 503 | Check `DATABASE_URL`, network access, Neon/local PostgreSQL credentials and whether `alembic upgrade head` completed. Do not paste the URL into chat/logs. |
| Microphone button errors | Allow microphone access and use localhost or HTTPS. |
| Upload returns 413 or 415 | The file is above `MAX_AUDIO_UPLOAD_MB` or has an unsupported extension. |
| Transcription returns 503 or takes time | Install project requirements with a supported Python (3.13 recommended), confirm internet access for first model download, and check server output. |
| Saved draft is not shown | Go to Clinical Notes and refresh its list. Transcript/recording details are saved, but the current consultation modal does not reload those earlier details after a page refresh. |
| Approval button rejects edits later | This is expected: approved notes/prescriptions are locked by backend rules. |

## 15. What this project does not claim

This is a development documentation aid, not a validated clinical system. The local extractor is simple literal text matching. It does not verify clinical correctness, medication safety, completeness or transcription accuracy. A clinician must review source text and every draft before approval. Use synthetic or properly de-identified data during development. Production hosting, HTTPS, backups, retention/deletion, consent handling, monitoring and clinical evaluation need separate work.
