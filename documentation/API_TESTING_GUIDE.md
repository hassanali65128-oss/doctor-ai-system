# API Testing Guide & Test Cases

**Project:** AI-Powered Doctor's Note Taker & Prescription System  
**Scope:** Step 4 Backend REST APIs  
**Base URL:** `http://127.0.0.1:8000`  
**Swagger UI:** `http://127.0.0.1:8000/docs`  

---

## 1. Prerequisites & Server Startup

1. Ensure PostgreSQL is running and migrations are applied (`alembic upgrade head`).
2. Start the FastAPI backend:
   ```powershell
   cd f:\doctor-ai-system\backend
   .\venv\Scripts\Activate.ps1
   uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
   ```
3. Run the automated pytest suite anytime:
   ```powershell
   cd f:\doctor-ai-system\backend
   .\venv\Scripts\pytest.exe -v
   ```
   > Automated tests use an isolated in-memory SQLite database and never modify PostgreSQL data.

---

## 2. How to Authenticate in Swagger UI (`/docs`)

1. Run **TC-AUTH-01** (`POST /api/auth/register`) to create a doctor account.
2. Click the green **Authorize** button at the top-right of `/docs`.
3. In the `username` field, enter your **email** (e.g., `dr.one@example.com`).
4. In the `password` field, enter your **password** (e.g., `StrongPass123!`).
5. Click **Authorize → Close**.
6. All protected endpoints will now automatically send `Authorization: Bearer <token>`.

---

## 3. Health Check Test Cases

| ID | Method & Endpoint | Auth | Expected Status | Expected Result |
|---|---|---|---|---|
| **TC-HLTH-01** | `GET /api/health` | No | `200 OK` | `{"status": "healthy", "project": "AI-Powered Doctor's Note Taker & Prescription System"}` |
| **TC-HLTH-02** | `GET /api/health/db` | No | `200 OK` | `{"status": "healthy", "database": "connected"}` |

---

## 4. Authentication & Authorization Test Cases

### TC-AUTH-01: Register Doctor A (Valid)
- **Endpoint:** `POST /api/auth/register`
- **Auth:** No
- **Body:**
  ```json
  {
    "full_name": "Dr. One",
    "email": "dr.one@example.com",
    "password": "StrongPass123!"
  }
  ```
- **Expected Status:** `201 Created`
- **Verify:**
  - `role` is `"doctor"` (never `"admin"`).
  - `hashed_password` is **NOT** present in the response.
  - Save returned `id` as `DOCTOR_1_ID`.

### TC-AUTH-02: Register Duplicate Email (Negative)
- **Endpoint:** `POST /api/auth/register`
- **Body:** Same as TC-AUTH-01
- **Expected Status:** `409 Conflict`
- **Verify:** Error detail mentions account with this email already exists.

### TC-AUTH-03: Register Short Password (Validation)
- **Endpoint:** `POST /api/auth/register`
- **Body:**
  ```json
  {
    "full_name": "Short Pass",
    "email": "short@example.com",
    "password": "123"
  }
  ```
- **Expected Status:** `422 Unprocessable Entity`

### TC-AUTH-04: Register Doctor B (For IDOR / Isolation Tests)
- **Endpoint:** `POST /api/auth/register`
- **Body:**
  ```json
  {
    "full_name": "Dr. Two",
    "email": "dr.two@example.com",
    "password": "StrongPass123!"
  }
  ```
- **Expected Status:** `201 Created`
- **Verify:** Save returned `id` as `DOCTOR_2_ID`.

### TC-AUTH-05: Login (Valid JSON)
- **Endpoint:** `POST /api/auth/login`
- **Body:**
  ```json
  {
    "email": "dr.one@example.com",
    "password": "StrongPass123!"
  }
  ```
- **Expected Status:** `200 OK`
- **Verify:** Returns `access_token`, `token_type: "bearer"`, `expires_in_minutes`, and `user`. Save token as `TOKEN_1`.

### TC-AUTH-06: Login (Wrong Password)
- **Endpoint:** `POST /api/auth/login`
- **Body:**
  ```json
  {
    "email": "dr.one@example.com",
    "password": "WrongPassword!"
  }
  ```
- **Expected Status:** `401 Unauthorized`

### TC-AUTH-07: Access Protected Route Without Token
- **Endpoint:** `GET /api/patients` (and `GET /api/auth/me`, `GET /api/dashboard/summary`)
- **Auth:** None
- **Expected Status:** `401 Unauthorized`

### TC-AUTH-08: Get Current User
- **Endpoint:** `GET /api/auth/me`
- **Auth:** `TOKEN_1`
- **Expected Status:** `200 OK`
- **Verify:** Returns `dr.one@example.com` without `hashed_password`.

### TC-AUTH-09: Logout
- **Endpoint:** `POST /api/auth/logout`
- **Auth:** `TOKEN_1`
- **Expected Status:** `200 OK`
- **Verify:** Returns logout message instructing client to discard token; writes `USER_LOGOUT` to `audit_logs`.

### TC-AUTH-10: Doctor Accessing Admin-Only Users Endpoint (RBAC)
- **Endpoint:** `GET /api/users`
- **Auth:** `TOKEN_1` (doctor role)
- **Expected Status:** `403 Forbidden`

> **Optional Admin Test:** To test `GET /api/users`, `GET /api/users/{id}`, and `PUT /api/users/{id}` as admin, promote a user locally in PostgreSQL:
> ```sql
> UPDATE users SET role = 'admin' WHERE email = 'admin@example.com';
> ```
> Then log in again to get an admin token and expect `200 OK`.

---

## 5. Patient Management Test Cases

*(Use `TOKEN_1` for all requests unless noted.)*

### TC-PAT-01: Create Patient (Valid)
- **Endpoint:** `POST /api/patients`
- **Body:**
  ```json
  {
    "full_name": "Jane Demo",
    "date_of_birth": "1990-05-14",
    "gender": "Female",
    "phone": "555-0100",
    "email": "jane.demo@example.com",
    "address": "123 Demo Street",
    "allergies": "Penicillin",
    "medical_history": "None reported"
  }
  ```
- **Expected Status:** `201 Created`
- **Verify:** Save returned `id` as `PATIENT_ID`.

### TC-PAT-02: Create Patient (Missing Required Fields)
- **Endpoint:** `POST /api/patients`
- **Body:**
  ```json
  {
    "full_name": ""
  }
  ```
- **Expected Status:** `422 Unprocessable Entity`

### TC-PAT-03: List Patients with Search & Pagination
- **Endpoint:** `GET /api/patients?search=Jane&skip=0&limit=10`
- **Expected Status:** `200 OK`
- **Verify:** Response contains `items`, `total` (`>= 1`), `skip`, `limit`.

### TC-PAT-04: Get Patient by ID
- **Endpoint:** `GET /api/patients/{PATIENT_ID}`
- **Expected Status:** `200 OK`

### TC-PAT-05: Get Non-Existent Patient
- **Endpoint:** `GET /api/patients/999999`
- **Expected Status:** `404 Not Found`

### TC-PAT-06: Update Patient
- **Endpoint:** `PUT /api/patients/{PATIENT_ID}`
- **Body:**
  ```json
  {
    "phone": "555-0199",
    "allergies": "Penicillin, Sulfa drugs"
  }
  ```
- **Expected Status:** `200 OK`
- **Verify:** `phone` and `allergies` are updated.

### TC-PAT-07: Safe Delete — Unlinked Patient
1. Create a temporary patient via `POST /api/patients` (save as `TEMP_PATIENT_ID`).
2. Call `DELETE /api/patients/{TEMP_PATIENT_ID}`.
- **Expected Status:** `200 OK`

### TC-PAT-08: Safe Delete — Patient With Linked Consultation (Blocked)
*(Run this after **TC-CON-01**.)*
- **Endpoint:** `DELETE /api/patients/{PATIENT_ID}`
- **Expected Status:** `409 Conflict`
- **Verify:** Record is **not** deleted; linked medical history is preserved.

---

## 6. Consultation Test Cases

### TC-CON-01: Create Consultation (Doctor A)
- **Endpoint:** `POST /api/consultations`
- **Auth:** `TOKEN_1`
- **Body:**
  ```json
  {
    "patient_id": 1,
    "doctor_id": 1,
    "chief_complaint": "Persistent dry cough for 5 days"
  }
  ```
  *(Replace `patient_id` with `PATIENT_ID` and `doctor_id` with `DOCTOR_1_ID`.)*
- **Expected Status:** `201 Created`
- **Verify:** Initial `status` is `"created"`. Save returned `id` as `CONSULTATION_ID`.

### TC-CON-02: Create Consultation with Non-Existent Patient
- **Endpoint:** `POST /api/consultations`
- **Auth:** `TOKEN_1`
- **Body:**
  ```json
  {
    "patient_id": 999999,
    "doctor_id": 1,
    "chief_complaint": "Test"
  }
  ```
- **Expected Status:** `404 Not Found`

### TC-CON-03: List Consultations with Filters
- **Endpoint:** `GET /api/consultations?patient_id={PATIENT_ID}&status=created&skip=0&limit=10`
- **Auth:** `TOKEN_1`
- **Expected Status:** `200 OK`
- **Verify:** Contains `CONSULTATION_ID`.

### TC-CON-04: IDOR Check — Doctor B Cannot Access Doctor A's Consultation
- **Endpoint:** `GET /api/consultations/{CONSULTATION_ID}`
- **Auth:** `TOKEN_2` (log in as `dr.two@example.com`)
- **Expected Status:** `403 Forbidden`

### TC-CON-05: Update Consultation Details
- **Endpoint:** `PUT /api/consultations/{CONSULTATION_ID}`
- **Auth:** `TOKEN_1`
- **Body:**
  ```json
  {
    "chief_complaint": "Persistent dry cough and mild fatigue"
  }
  ```
- **Expected Status:** `200 OK`

### TC-CON-06: Valid Status Transitions (`created` → `in_progress` → `completed`)
1. `PATCH /api/consultations/{CONSULTATION_ID}/status` with `{"status": "in_progress"}` → **`200 OK`**
2. `PATCH /api/consultations/{CONSULTATION_ID}/status` with `{"status": "completed"}` → **`200 OK`**

### TC-CON-07: Invalid Backward Status Transition (`completed` → `created`)
- **Endpoint:** `PATCH /api/consultations/{CONSULTATION_ID}/status`
- **Auth:** `TOKEN_1`
- **Body:** `{"status": "created"}`
- **Expected Status:** `400 Bad Request`

---

## 7. Clinical Notes (SOAP) Test Cases

### TC-NOTE-01: Create Clinical Note Draft
- **Endpoint:** `POST /api/clinical-notes`
- **Auth:** `TOKEN_1`
- **Body:**
  ```json
  {
    "consultation_id": 1,
    "doctor_id": 1,
    "subjective": "Patient reports cough for 5 days.",
    "objective": "Vitals stable; lungs clear.",
    "assessment": "Mild upper respiratory irritation (draft).",
    "plan": "Rest and hydration (draft)."
  }
  ```
- **Expected Status:** `201 Created`
- **Verify:** `status` is `"draft"` and `approved_at` is `null`. Save `id` as `NOTE_ID`.

### TC-NOTE-02: Update Draft Note
- **Endpoint:** `PUT /api/clinical-notes/{NOTE_ID}`
- **Auth:** `TOKEN_1`
- **Body:**
  ```json
  {
    "plan": "Rest, hydration, and follow up in 7 days if symptoms persist."
  }
  ```
- **Expected Status:** `200 OK`
- **Verify:** Passing `"status": "approved"` inside `PUT` does **not** approve the note (must use `/approve`).

### TC-NOTE-03: IDOR Check — Doctor B Cannot Approve Doctor A's Note
- **Endpoint:** `POST /api/clinical-notes/{NOTE_ID}/approve`
- **Auth:** `TOKEN_2`
- **Expected Status:** `403 Forbidden`

### TC-NOTE-04: Approve Note (Doctor A)
- **Endpoint:** `POST /api/clinical-notes/{NOTE_ID}/approve`
- **Auth:** `TOKEN_1`
- **Expected Status:** `200 OK`
- **Verify:** `status` is `"approved"` and `approved_at` is populated (UTC timestamp).

### TC-NOTE-05: Immutability Check — Cannot Overwrite Approved Note
- **Endpoint:** `PUT /api/clinical-notes/{NOTE_ID}`
- **Auth:** `TOKEN_1`
- **Body:** `{"plan": "Unauthorized overwrite attempt"}`
- **Expected Status:** `409 Conflict`

### TC-NOTE-06: Cannot Re-Approve Already Approved Note
- **Endpoint:** `POST /api/clinical-notes/{NOTE_ID}/approve`
- **Auth:** `TOKEN_1`
- **Expected Status:** `409 Conflict`

---

## 8. Prescription & Prescription Item Test Cases

### TC-RX-01: Create Prescription Draft with Items
- **Endpoint:** `POST /api/prescriptions`
- **Auth:** `TOKEN_1`
- **Body:**
  ```json
  {
    "consultation_id": 1,
    "doctor_id": 1,
    "patient_id": 1,
    "instructions": "Demo prescription draft — review before approving.",
    "items": [
      {
        "medicine_name": "Cetirizine",
        "strength": "10mg",
        "dosage": "1 tablet",
        "frequency": "Once daily",
        "duration": "5 days",
        "route": "Oral",
        "quantity": "5 tablets",
        "additional_instructions": "Take at bedtime"
      }
    ]
  }
  ```
- **Expected Status:** `201 Created`
- **Verify:** `status` is `"draft"`, `approved_at` is `null`, `items` length is `1`. Save `id` as `RX_ID`.

### TC-RX-02: Mismatched Patient ID Rejected
- **Endpoint:** `POST /api/prescriptions`
- **Auth:** `TOKEN_1`
- **Body:** Same as TC-RX-01 but with a `patient_id` that does not belong to `consultation_id`.
- **Expected Status:** `400 Bad Request`

### TC-RX-03: Add Medication Item to Draft Prescription
- **Endpoint:** `POST /api/prescriptions/{RX_ID}/items`
- **Auth:** `TOKEN_1`
- **Body:**
  ```json
  {
    "medicine_name": "Saline Nasal Spray",
    "strength": "0.9%",
    "dosage": "2 sprays",
    "frequency": "Twice daily",
    "duration": "7 days",
    "route": "Intranasal"
  }
  ```
- **Expected Status:** `201 Created`
- **Verify:** Save returned `id` as `ITEM_ID`.

### TC-RX-04: Update Medication Item in Draft Prescription
- **Endpoint:** `PUT /api/prescriptions/{RX_ID}/items/{ITEM_ID}`
- **Auth:** `TOKEN_1`
- **Body:** `{"duration": "10 days"}`
- **Expected Status:** `200 OK`

### TC-RX-05: Approve Prescription
- **Endpoint:** `POST /api/prescriptions/{RX_ID}/approve`
- **Auth:** `TOKEN_1`
- **Expected Status:** `200 OK`
- **Verify:** `status` is `"approved"` and `approved_at` is set.

### TC-RX-06: Immutability Check — Cannot Edit Approved Prescription or Items
- `PUT /api/prescriptions/{RX_ID}` with `{"instructions": "Overwrite"}` → **`409 Conflict`**
- `POST /api/prescriptions/{RX_ID}/items` → **`409 Conflict`**
- `PUT /api/prescriptions/{RX_ID}/items/{ITEM_ID}` → **`409 Conflict`**

### TC-RX-07: Cancel Prescription (Preserves Record)
- **Endpoint:** `POST /api/prescriptions/{RX_ID}/cancel`
- **Auth:** `TOKEN_1`
- **Expected Status:** `200 OK`
- **Verify:** `status` is `"cancelled"`; calling `GET /api/prescriptions/{RX_ID}` still returns the record.

---

## 9. Recording & Transcript Metadata Test Cases

### TC-REC-01: Store Recording Metadata
- **Endpoint:** `POST /api/recordings`
- **Auth:** `TOKEN_1`
- **Body:**
  ```json
  {
    "consultation_id": 1,
    "file_path": "private_storage/audio/demo_session.wav",
    "file_name": "demo_session.wav",
    "duration_seconds": 95.5,
    "file_size": 1024000,
    "recording_status": "uploaded"
  }
  ```
- **Expected Status:** `201 Created`
- **Verify:** Save returned `id` as `RECORDING_ID`.

### TC-REC-02: IDOR Check — Doctor B Cannot Access Recording Metadata
- **Endpoint:** `GET /api/recordings/{RECORDING_ID}`
- **Auth:** `TOKEN_2`
- **Expected Status:** `403 Forbidden`

### TC-TR-01: Store Transcript Metadata/Text
- **Endpoint:** `POST /api/transcripts`
- **Auth:** `TOKEN_1`
- **Body:**
  ```json
  {
    "consultation_id": 1,
    "recording_id": 1,
    "transcript_text": "Placeholder transcript text for API testing.",
    "language": "en",
    "transcription_status": "completed"
  }
  ```
- **Expected Status:** `201 Created`
- **Verify:** Save returned `id` as `TRANSCRIPT_ID`.

### TC-TR-02: IDOR Check — Doctor B Cannot Access Transcript
- **Endpoint:** `GET /api/transcripts/{TRANSCRIPT_ID}`
- **Auth:** `TOKEN_2`
- **Expected Status:** `403 Forbidden`

---

## 10. Dashboard Summary & Audit Log Verification

### TC-DASH-01: Fetch Live Dashboard Summary
- **Endpoint:** `GET /api/dashboard/summary`
- **Auth:** `TOKEN_1`
- **Expected Status:** `200 OK`
- **Verify:**
  - `total_patients`, `total_consultations`, `notes_pending_approval`, and `approved_prescriptions_count` reflect real database rows.
  - `recent_consultations` shows up to 5 latest consultations for Doctor A.
  - `recent_activity` shows recent `audit_logs` entries (no passwords, tokens, or sensitive clinical text).

---

## 11. Quick PowerShell Smoke Test Script

Run this after starting the backend to verify health, registration, login, and protected access:

```powershell
$base = "http://127.0.0.1:8000"

# 1. Health checks
Invoke-RestMethod "$base/api/health"
Invoke-RestMethod "$base/api/health/db"

# 2. Register doctor (ignore 409 if already registered)
try {
  Invoke-RestMethod -Method Post -Uri "$base/api/auth/register" -ContentType "application/json" -Body (@{
    full_name = "Dr. Smoke Test"
    email     = "smoke.doctor@example.com"
    password  = "StrongPass123!"
  } | ConvertTo-Json)
} catch {
  Write-Host "User may already exist: $($_.Exception.Response.StatusCode)"
}

# 3. Login and grab JWT token
$login = Invoke-RestMethod -Method Post -Uri "$base/api/auth/login" -ContentType "application/json" -Body (@{
  email    = "smoke.doctor@example.com"
  password = "StrongPass123!"
} | ConvertTo-Json)

$headers = @{ Authorization = "Bearer $($login.access_token)" }

# 4. Call protected endpoints
Invoke-RestMethod -Uri "$base/api/auth/me" -Headers $headers
Invoke-RestMethod -Uri "$base/api/dashboard/summary" -Headers $headers
```

---

## 12. Test Execution Checklist

- [ ] `GET /api/health` and `GET /api/health/db` return `200 OK`
- [ ] Registration always sets `role = doctor` and never exposes `hashed_password`
- [ ] Invalid login returns `401` and missing token returns `401`
- [ ] Doctor calling `GET /api/users` returns `403`
- [ ] Patient CRUD, search, pagination, and safe delete (`409` when linked) work
- [ ] Consultation ownership (IDOR `403`) and status transitions work
- [ ] Clinical notes start as `draft`, approve with timestamp, and block overwrites (`409`)
- [ ] Prescriptions & items work in `draft`, lock after `approved` (`409`), and preserve record on `cancel`
- [ ] Recordings & transcripts metadata enforce consultation ownership (`403`)
- [ ] `GET /api/dashboard/summary` returns live DB statistics and audit activity
