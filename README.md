# MedNote AI

A locally runnable full stack clinical documentation demo. It supports doctor login, patient and consultation records, private audio upload, Gemini speech-to-text, automatic source-linked SOAP and prescription drafts, doctor review and approval, and prescription PDF export.

## Project layout

```text
backend/
  app/                 FastAPI routes, models, schemas and services
  alembic/             Database migrations
  tests/               API and database tests
  private_storage/     Runtime audio files (git-ignored)
  .env.example         Backend configuration template
frontend/
  src/                 React pages, components and API clients
documentation/
  PHASE_AUDIT.md       Guide-to-repository status and completion tracker
  SETUP_AND_RUN.md     Manual setup and run guide
```

## Quick start

See [Setup and Run](documentation/SETUP_AND_RUN.md). For local development, install Python, Node.js and PostgreSQL, configure `backend/.env`, apply Alembic migrations, then start FastAPI and Vite in two terminals. Transcription uses the Gemini API. SOAP and prescription drafts still use conservative literal extraction and do not infer diagnoses or medication directions.

For the screen-by-screen walkthrough, system architecture, data flow and UI locations, see the [End-to-End Guide](documentation/END_TO_END_GUIDE.md).

For the screen-by-screen walkthrough, system architecture, data flow and UI locations, see the [End-to-End Guide](documentation/END_TO_END_GUIDE.md).

## Safety and scope

Use synthetic data only. Audio is held in private backend storage and sent to Gemini for transcription; its temporary Gemini upload is deleted after the request. The SOAP extractor copies explicit statements and vital signs; it does not diagnose or recommend treatment. A qualified clinician must review all generated text and explicitly approve clinical notes and prescriptions. This project is a development demo and is not a validated clinical device or production-ready medical record system.

## Progress

The guide phase comparison is maintained in [Phase Audit](documentation/PHASE_AUDIT.md). Production hosting, DNS, managed database credentials, backups and operational controls require choices in the user's environment and are not created by the local setup.
