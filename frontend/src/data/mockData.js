/**
 * Demonstration mock data for Step 3 UI development.
 * All records below are fictional placeholders and do NOT represent real patients.
 * This file is intentionally isolated from UI components so it can later be replaced
 * with live FastAPI / Axios service calls in Step 4.
 */

export const currentDoctor = {
  id: 'DOC-001',
  fullName: 'Dr. Sarah Mitchell',
  initials: 'SM',
  specialty: 'Internal Medicine',
  email: 's.mitchell@mednote-demo.local',
  licenseNumber: 'DEMO-MD-48219',
  department: 'Outpatient Clinical Care',
  phone: '+1 (555) 010-4821',
}

export const initialPatients = [
  {
    id: 'PAT-1001',
    fullName: 'Elena Vance (Demo)',
    dateOfBirth: '1988-04-12',
    age: 38,
    gender: 'Female',
    phone: '+1 (555) 014-2201',
    email: 'elena.vance@demo.local',
    address: '412 Oakwood Ave, Suite B, Demo City',
    allergies: 'Penicillin',
  },
  {
    id: 'PAT-1002',
    fullName: 'Marcus Chen (Demo)',
    dateOfBirth: '1975-09-23',
    age: 51,
    gender: 'Male',
    phone: '+1 (555) 014-3384',
    email: 'marcus.chen@demo.local',
    address: '89 Harbor View Rd, Demo City',
    allergies: 'None reported',
  },
  {
    id: 'PAT-1003',
    fullName: 'Priya Nair (Demo)',
    dateOfBirth: '1994-01-30',
    age: 32,
    gender: 'Female',
    phone: '+1 (555) 014-5109',
    email: 'priya.nair@demo.local',
    address: '275 Maple Street, Apt 4C, Demo City',
    allergies: 'Sulfa drugs',
  },
  {
    id: 'PAT-1004',
    fullName: 'David Kowalski (Demo)',
    dateOfBirth: '1962-11-08',
    age: 64,
    gender: 'Male',
    phone: '+1 (555) 014-7742',
    email: 'david.kowalski@demo.local',
    address: '1504 Pinecrest Blvd, Demo City',
    allergies: 'Aspirin',
  },
  {
    id: 'PAT-1005',
    fullName: 'Hannah Brooks (Demo)',
    dateOfBirth: '2001-06-19',
    age: 25,
    gender: 'Female',
    phone: '+1 (555) 014-9035',
    email: 'hannah.brooks@demo.local',
    address: '63 Riverbend Lane, Demo City',
    allergies: 'None reported',
  },
]

export const initialConsultations = [
  {
    id: 'CON-2001',
    patientId: 'PAT-1001',
    patientName: 'Elena Vance (Demo)',
    doctorName: 'Dr. Sarah Mitchell',
    consultationDate: '2026-12-28',
    chiefComplaint: 'Persistent dry cough for 5 days',
    status: 'in_progress',
    notes: 'Demo consultation placeholder — awaiting audio/transcription integration.',
  },
  {
    id: 'CON-2002',
    patientId: 'PAT-1002',
    patientName: 'Marcus Chen (Demo)',
    doctorName: 'Dr. Sarah Mitchell',
    consultationDate: '2026-12-27',
    chiefComplaint: 'Follow-up for elevated blood pressure readings',
    status: 'completed',
    notes: 'Demo consultation placeholder — routine follow-up review.',
  },
  {
    id: 'CON-2003',
    patientId: 'PAT-1003',
    patientName: 'Priya Nair (Demo)',
    doctorName: 'Dr. Sarah Mitchell',
    consultationDate: '2026-12-26',
    chiefComplaint: 'Recurring tension headaches over 2 weeks',
    status: 'completed',
    notes: 'Demo consultation placeholder — draft SOAP note pending review.',
  },
  {
    id: 'CON-2004',
    patientId: 'PAT-1004',
    patientName: 'David Kowalski (Demo)',
    doctorName: 'Dr. Sarah Mitchell',
    consultationDate: '2026-12-25',
    chiefComplaint: 'Mild knee discomfort after walking',
    status: 'created',
    notes: 'Demo consultation placeholder — scheduled intake.',
  },
]

export const initialClinicalNotes = [
  {
    id: 'NOTE-3001',
    consultationId: 'CON-2001',
    patientName: 'Elena Vance (Demo)',
    consultationDate: '2026-12-28',
    lastUpdated: '2026-12-28 14:15',
    status: 'draft',
    subjective:
      '[Placeholder] Patient reports a dry, non-productive cough starting approximately 5 days ago, slightly worse at night. Denies fever or shortness of breath.',
    objective:
      '[Placeholder] Vital signs within normal demonstration range. Lungs clear to auscultation bilaterally; mild pharyngeal erythema noted.',
    assessment:
      '[Placeholder] Findings consistent with possible mild viral upper respiratory irritation. Requires clinician verification before finalization.',
    plan:
      '[Placeholder] Supportive hydration and rest recommended for review. Clinician to confirm final care plan and follow-up timing.',
  },
  {
    id: 'NOTE-3002',
    consultationId: 'CON-2002',
    patientName: 'Marcus Chen (Demo)',
    consultationDate: '2026-12-27',
    lastUpdated: '2026-12-27 16:40',
    status: 'approved',
    subjective:
      '[Placeholder] Routine follow-up for home blood pressure log review. Patient reports good adherence to lifestyle guidance.',
    objective:
      '[Placeholder] Recorded demonstration BP trend shows modest improvement compared to prior placeholder visit.',
    assessment:
      '[Placeholder] Stable demo follow-up case documented for interface preview.',
    plan:
      '[Placeholder] Continue home monitoring log and return for scheduled routine check in 4 weeks.',
  },
  {
    id: 'NOTE-3003',
    consultationId: 'CON-2003',
    patientName: 'Priya Nair (Demo)',
    consultationDate: '2026-12-26',
    lastUpdated: '2026-12-26 11:20',
    status: 'draft',
    subjective:
      '[Placeholder] Describes dull bilateral headache occurring 3–4 afternoons per week, often following extended screen time.',
    objective:
      '[Placeholder] Demonstration neurological screening unremarkable. Mild neck muscle tenderness noted.',
    assessment:
      '[Placeholder] Likely tension-type headache presentation — draft only, pending doctor review.',
    plan:
      '[Placeholder] Discuss ergonomic breaks, hydration, and symptom diary. Doctor approval required before issuing instructions.',
  },
]

export const initialPrescriptions = [
  {
    id: 'RX-4001',
    consultationId: 'CON-2001',
    patientName: 'Elena Vance (Demo)',
    prescriptionDate: '2026-12-28',
    status: 'draft',
    instructions: 'Demonstration draft only — must be reviewed and signed by a licensed clinician.',
    items: [
      {
        id: 'RXI-1',
        medicineName: 'Cetirizine (Sample)',
        strength: '10 mg',
        dosage: '1 tablet',
        frequency: 'Once daily at bedtime',
        duration: '5 days',
        route: 'Oral',
        additionalInstructions: 'May cause mild drowsiness (placeholder guidance).',
      },
      {
        id: 'RXI-2',
        medicineName: 'Saline Nasal Spray (Sample)',
        strength: '0.9%',
        dosage: '2 sprays',
        frequency: 'Twice daily',
        duration: '7 days',
        route: 'Intranasal',
        additionalInstructions: 'Use as needed for nasal dryness (placeholder guidance).',
      },
    ],
  },
  {
    id: 'RX-4002',
    consultationId: 'CON-2002',
    patientName: 'Marcus Chen (Demo)',
    prescriptionDate: '2026-12-27',
    status: 'approved',
    instructions: 'Demonstration approved record for UI styling comparison only.',
    items: [
      {
        id: 'RXI-3',
        medicineName: 'Lisinopril (Sample)',
        strength: '10 mg',
        dosage: '1 tablet',
        frequency: 'Once daily in the morning',
        duration: '30 days',
        route: 'Oral',
        additionalInstructions: 'Monitor home blood pressure weekly (placeholder guidance).',
      },
    ],
  },
  {
    id: 'RX-4003',
    consultationId: 'CON-2003',
    patientName: 'Priya Nair (Demo)',
    prescriptionDate: '2026-12-26',
    status: 'draft',
    instructions: 'Demonstration draft only — awaiting clinician review.',
    items: [
      {
        id: 'RXI-4',
        medicineName: 'Acetaminophen (Sample)',
        strength: '500 mg',
        dosage: '1 tablet',
        frequency: 'As needed (max 3 times daily)',
        duration: '3 days',
        route: 'Oral',
        additionalInstructions: 'Take with water; do not exceed recommended daily limit (placeholder).',
      },
    ],
  },
]

export const recentActivities = [
  {
    id: 'ACT-1',
    title: 'Draft clinical note created',
    description: 'Elena Vance (Demo) — pending doctor approval',
    time: '12 mins ago',
    type: 'note',
  },
  {
    id: 'ACT-2',
    title: 'Prescription draft prepared',
    description: 'RX-4001 for Elena Vance (Demo) — 2 sample items',
    time: '25 mins ago',
    type: 'prescription',
  },
  {
    id: 'ACT-3',
    title: 'Clinical note marked approved',
    description: 'Marcus Chen (Demo) — NOTE-3002 (demo status)',
    time: 'Yesterday',
    type: 'approved',
  },
  {
    id: 'ACT-4',
    title: 'Consultation intake recorded',
    description: 'David Kowalski (Demo) — CON-2004',
    time: '3 days ago',
    type: 'consultation',
  },
]

export function calculateAgeFromDob(dobString) {
  if (!dobString) return '—'
  const dob = new Date(dobString)
  if (Number.isNaN(dob.getTime())) return '—'
  const today = new Date()
  let age = today.getFullYear() - dob.getFullYear()
  const monthDiff = today.getMonth() - dob.getMonth()
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    age -= 1
  }
  return age >= 0 ? age : '—'
}
