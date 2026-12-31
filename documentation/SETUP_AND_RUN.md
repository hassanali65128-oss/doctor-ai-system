# Setup and run notes

For an explanation of each screen and how records move through the app, see [End-to-End Guide](END_TO_END_GUIDE.md). For the original guide's phase status, see [Phase Audit](PHASE_AUDIT.md).

For an explanation of each screen and how records move through the app, see [End-to-End Guide](END_TO_END_GUIDE.md). For the original guide's phase status, see [Phase Audit](PHASE_AUDIT.md).

These instructions are for Windows PowerShell. Commands are run from the project root unless a `cd` command is shown. macOS/Linux users can replace `.venv\Scripts\Activate.ps1` with `source .venv/bin/activate` and use `npm` instead of `npm.cmd`.

## Free local development requirements

- Python 3.11 or newer, with pip (Python 3.13 is recommended; the current Python 3.15 runtime does not yet have a required ONNX Runtime wheel)
- Node.js LTS and npm
- PostgreSQL locally, or a PostgreSQL connection URL you already have
- A browser with microphone access for audio capture

Transcription uses the Gemini API and requires a valid Google AI Studio Gemini Developer API key in `backend/.env`. Audio is uploaded temporarily to Google for transcription and the temporary file is deleted after the request. Manual transcript entry remains available without Gemini. Set `TRANSCRIPTION_PROVIDER=local` only if you specifically want the local faster-whisper path.

## Configure the backend

```powershell
cd backend
if (!(Test-Path .env)) { Copy-Item .env.example .env }
# Install Python 3.13 first if it is not already available on this machine.
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

Edit `backend/.env` and set:

- `DATABASE_URL`: your PostgreSQL URL. For Neon, copy the connection string from the Neon project dashboard and keep it private in this ignored `.env` file. It usually looks like `postgresql://USER:PASSWORD@HOST/DBNAME?sslmode=require`. The backend accepts this form and uses the installed psycopg2 driver. URL-encode special characters in the password if needed.
- `JWT_SECRET_KEY`: a long random secret. Generate one in PowerShell with `python -c "import secrets; print(secrets.token_urlsafe(48))"` and paste it into the `.env` file. Never commit or share the value.
- `FRONTEND_URL`: leave as `http://localhost:5173` for local development.
- `WHISPER_MODEL`: optional. Defaults to `base`; use `small` for better accuracy at higher CPU and disk cost, or `tiny` for a faster demo.
- `GEMINI_API_KEY`: required when `TRANSCRIPTION_PROVIDER=gemini`; use a Gemini Developer API key from Google AI Studio. Keep it private.
- `TRANSCRIPTION_PROVIDER`: defaults to `gemini`.
- `GEMINI_TRANSCRIPTION_MODEL`: defaults to `gemini-transcribe-1`.
- `MAX_AUDIO_UPLOAD_MB`: optional; defaults to `25`.

If you prefer to avoid any hosted service, install PostgreSQL locally and set `DATABASE_URL` to your local database. Creating the database/user and copying the connection string into `.env` are manual steps because credentials are specific to your machine/account.

Apply the schema:

```powershell
alembic upgrade head
```

Start the backend in this terminal:

```powershell
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Check `http://127.0.0.1:8000/api/health`, `http://127.0.0.1:8000/api/health/db`, and `http://127.0.0.1:8000/docs`.

## Configure and start the frontend

Open a second PowerShell terminal at the project root:

```powershell
cd frontend
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd ci
npm.cmd run dev
```

Open `http://localhost:5173`. Set `VITE_API_BASE_URL` in `frontend/.env` only if the backend is at a different address. Restart Vite after changing `.env`.

## Use the workflow

1. Register a doctor account from the login screen.
2. Add a synthetic patient and create a consultation.
3. Open that consultation, allow microphone access, record, stop and upload.
4. Select **Transcribe with Gemini**. Keep the server running while Gemini processes the audio.
5. Transcription sends the audio to Gemini, which detects the language and returns a verbatim transcript. It then automatically creates a saved SOAP draft and prescription draft. Draft extraction is local and literal; it does not infer diagnoses or medication directions. **Prepare SOAP draft** can retry/retrieve the same drafts.
6. Open Clinical Notes to review/edit the SOAP draft, then approve only after clinician review. Regeneration creates a new version and retains earlier approved versions.
7. Open Prescriptions to review/edit medication rows. Only explicit medication orders are extracted; if none are found, add or verify details yourself. Approve only after review, then use **PDF** to download the prescription.

Microphone access is available on localhost and secure HTTPS origins. Permission denial, unsupported browser recording formats, network errors and upload limits are reported in the UI.

## Verify locally

From the backend folder, with the virtual environment active:

```powershell
python -m pytest
```

From the frontend folder:

```powershell
npm.cmd run lint
npm.cmd run build
```

The API suite uses an isolated in-memory SQLite database and synthetic test records. It does not touch the configured PostgreSQL database. End-to-end app use requires a working PostgreSQL URL and successful Alembic migration.

## Manual items and limitations

- You supply the database URL and database itself. Keep Neon/local DB credentials only in `backend/.env`.
- You supply a random JWT secret. Do not use the example placeholder.
- Gemini transcription needs a valid Gemini Developer API key and internet access. Manual transcript creation remains available without it; local faster-whisper is an optional fallback.
- Hosting, HTTPS, backups, monitoring, retention/deletion policy, consent workflow, and production security review are not configured by the local app.
- Use only synthetic or properly de-identified content. Do not put real patient data into this development project.
