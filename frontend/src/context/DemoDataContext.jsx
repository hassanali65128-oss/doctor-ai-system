import { createContext, useState } from 'react'
import {
  calculateAgeFromDob,
  currentDoctor,
  initialClinicalNotes,
  initialConsultations,
  initialPatients,
  initialPrescriptions,
} from '../data/mockData'

// eslint-disable-next-line react-refresh/only-export-components
export const DemoDataContext = createContext(null)

/**
 * Holds frontend-only demonstration state for Step 3.
 * Keeping state in one provider lets Dashboard, Patients, and Consultations
 * stay synchronized and makes replacing mock state with API calls easier later.
 */
export function DemoDataProvider({ children }) {
  const [patients, setPatients] = useState(initialPatients)
  const [consultations, setConsultations] = useState(initialConsultations)
  const [clinicalNotes] = useState(initialClinicalNotes)
  const [prescriptions] = useState(initialPrescriptions)

  const addPatient = (patientInput) => {
    const nextNumber = 1001 + patients.length
    const newPatient = {
      id: `PAT-${nextNumber}`,
      fullName: patientInput.fullName,
      dateOfBirth: patientInput.dateOfBirth,
      age: calculateAgeFromDob(patientInput.dateOfBirth),
      gender: patientInput.gender,
      phone: patientInput.phone,
      email: patientInput.email || '—',
      address: patientInput.address || '—',
      allergies: patientInput.allergies || 'None reported',
    }
    setPatients((prev) => [newPatient, ...prev])
    return newPatient
  }

  const addConsultation = (consultationInput) => {
    const nextNumber = 2001 + consultations.length
    const today = new Date().toISOString().slice(0, 10)
    const newConsultation = {
      id: `CON-${nextNumber}`,
      patientId: consultationInput.patientId,
      patientName: consultationInput.patientName,
      doctorName: currentDoctor.fullName,
      consultationDate: today,
      chiefComplaint: consultationInput.chiefComplaint,
      status: 'created',
      notes: consultationInput.notes || 'No additional intake notes provided (demo).',
    }
    setConsultations((prev) => [newConsultation, ...prev])
    return newConsultation
  }

  return (
    <DemoDataContext.Provider
      value={{
        patients,
        consultations,
        clinicalNotes,
        prescriptions,
        addPatient,
        addConsultation,
      }}
    >
      {children}
    </DemoDataContext.Provider>
  )
}
