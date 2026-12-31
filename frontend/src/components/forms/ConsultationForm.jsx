import { useState } from 'react'
import Button from '../common/Button'

function ConsultationForm({ patients, doctorId, onSubmit, onCancel, isSubmitting = false, submitError = '' }) {
  const [patientId, setPatientId] = useState('')
  const [chiefComplaint, setChiefComplaint] = useState('')
  const [errors, setErrors] = useState({})

  const validate = () => {
    const nextErrors = {}
    if (!patientId) nextErrors.patientId = 'Please select a patient.'
    if (!chiefComplaint.trim()) nextErrors.chiefComplaint = 'Chief complaint is required.'
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!validate()) return

    await onSubmit({
      patient_id: Number(patientId),
      doctor_id: Number(doctorId),
      chief_complaint: chiefComplaint.trim(),
      status: 'created',
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {submitError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {submitError}
        </div>
      )}

      <div>
        <label
          htmlFor="consultation-patient"
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          Patient<span className="ml-0.5 text-rose-500">*</span>
        </label>
        <select
          id="consultation-patient"
          name="patient_id"
          value={patientId}
          onChange={(event) => {
            setPatientId(event.target.value)
            if (errors.patientId) setErrors((prev) => ({ ...prev, patientId: '' }))
          }}
          className={`w-full rounded-lg border bg-white px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
            errors.patientId
              ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-100'
              : 'border-slate-200 focus:border-teal-500 focus:ring-teal-100'
          }`}
        >
          <option value="">Select a patient</option>
          {patients.map((patient) => (
            <option key={patient.id} value={patient.id}>
              {patient.full_name} (ID #{patient.id})
            </option>
          ))}
        </select>
        {errors.patientId && <p className="mt-1 text-xs text-rose-600">{errors.patientId}</p>}
      </div>

      <div>
        <label
          htmlFor="chief-complaint"
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          Chief Complaint<span className="ml-0.5 text-rose-500">*</span>
        </label>
        <textarea
          id="chief-complaint"
          name="chief_complaint"
          rows={3}
          value={chiefComplaint}
          onChange={(event) => {
            setChiefComplaint(event.target.value)
            if (errors.chiefComplaint) setErrors((prev) => ({ ...prev, chiefComplaint: '' }))
          }}
          placeholder="e.g., Persistent cough for 5 days"
          className={`w-full rounded-lg border bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
            errors.chiefComplaint
              ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-100'
              : 'border-slate-200 focus:border-teal-500 focus:ring-teal-100'
          }`}
        />
        {errors.chiefComplaint && (
          <p className="mt-1 text-xs text-rose-600">{errors.chiefComplaint}</p>
        )}
      </div>

      <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
        <Button variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={isSubmitting}>
          {isSubmitting ? 'Creating...' : 'Create Consultation'}
        </Button>
      </div>
    </form>
  )
}

export default ConsultationForm
