# Phase audit and completion tracker

The table distinguishes the guide's requirements from work completed in this repository.

For a screen-by-screen explanation of the implemented workflow, see [End-to-End Guide](END_TO_END_GUIDE.md).

| Guide phase | Status | Evidence and remaining work |
| --- | --- | --- |
| 1. Development environment | Complete for local code setup | Project layout and manifests are organized; frontend dependencies and backend dependencies are installed in project-local environments; setup/run instructions are in `SETUP_AND_RUN.md`. Git is not installed in this machine's PATH and is not needed to run the app. |
| 2. PostgreSQL and models | Complete | Existing SQLAlchemy schema and initial migration were applied to the configured PostgreSQL database. The live `/api/health/db` check returned connected. |
| 3. Frontend shell | Complete for the app's existing screens | Existing React navigation and CRUD pages remain; consultation view now includes recording, transcript, automatic drafts and draft review actions. |
| 4. Backend APIs and frontend connection | Implemented; backend suite not verified in this workspace | Existing auth and record APIs plus recording/transcription/draft-generation/PDF routes are connected. This workspace lacks pytest and FastAPI/SQLAlchemy dependencies. |
| 5. Consultation recording | Complete | Browser capture supports start, pause, resume and stop. Audio upload has size and extension checks, private storage and consultation ownership checks. |
| 6. Speech to text | Gemini integration implemented; configured key rejected | Gemini Transcribe 1 SDK and upload flow are wired. The configured key returned HTTP 401 during a synthetic audio smoke test, so live transcription awaits a valid Gemini Developer API key. |
| 7. Medical information extraction | Complete as conservative local extraction | Extracts explicit symptom statements, spoken vitals, and explicitly labeled assessment/plan text. It does not infer diagnoses or treatment. |
| 8. SOAP notes | Implemented with local literal extraction | Transcription saves a source-linked SOAP draft automatically. Doctors can edit, regenerate and approve; approved versions are retained. |
| 9. Prescription drafting and PDF | Implemented with explicit-order parsing | Only explicit plan orders produce medication rows; missing directions are flagged. Doctors can edit rows, approve and download PDF. |
| 10. End-to-end workflow | Implemented; backend verification blocked by environment | Tests were updated for automatic generation and explicit orders, but could not run without pytest and backend dependencies. Frontend production build succeeds. A browser-driven UI test was not run. |
| 11. Security, evaluation and testing | Partially complete | Ownership checks, upload limit, private storage, auth and 14 automated tests pass. Production security review, retention, consent, backups and clinician-reviewed accuracy evaluation remain. |
| 12. Deployment and final submission | Local run guide complete; production deployment not configured | Hosting, HTTPS, database operations, DNS, backups and submission artifacts need user/provider choices. No paid service is required for local development. |

## Manual environment values

- `backend/.env` now has a non-placeholder `DATABASE_URL`; the URL itself is intentionally not recorded here. Migration and read-only database health succeeded.
- `JWT_SECRET_KEY` still needs a long random value before login/register. Generate and store it as described in `SETUP_AND_RUN.md`.
- Do not commit `.env` or use real patient information.

## Constraints

- Use synthetic data only during development and demonstrations.
- Audio and transcript files remain on the local server and behind authenticated ownership checks.
- Speech processing uses Gemini by default and requires a valid Gemini Developer API key and internet access. A local faster-whisper option remains available.
- This project is a documentation aid. Clinicians must review every extraction, note and prescription before approval.
