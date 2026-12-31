import { useState } from 'react'
import Button from '../common/Button'
import Input from '../common/Input'

function buildInitialState(patient) {
  return {
    full_name: patient?.full_name || '',
    date_of_birth: patient?.date_of_birth || '',
    gender: patient?.gender || '',
    phone: patient?.phone || '',
    email: patient?.email || '',
    address: patient?.address || '',
    allergies: patient?.allergies || '',
    medical_history: patient?.medical_history || '',
  }
}

function PatientForm({ initialValues = null, onSubmit, onCancel, isSubmitting = false, submitError = '' }) {
  const [formData, setFormData] = useState(() => buildInitialState(initialValues))
  const [errors, setErrors] = useState({})

  const handleChange = (event) => {
    const { name, value } = event.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }))
    }
  }

  const validate = () => {
    const nextErrors = {}
    if (!formData.full_name.trim()) nextErrors.full_name = 'Full name is required.'
    if (!formData.date_of_birth) nextErrors.date_of_birth = 'Date of birth is required.'
    if (!formData.gender) nextErrors.gender = 'Please select a gender.'
    if (!formData.phone.trim()) nextErrors.phone = 'Phone number is required.'
    if (formData.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      nextErrors.email = 'Please enter a valid email address.'
    }
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!validate()) return

    await onSubmit({
      full_name: formData.full_name.trim(),
      date_of_birth: formData.date_of_birth,
      gender: formData.gender,
      phone: formData.phone.trim(),
      email: formData.email.trim() || null,
      address: formData.address.trim() || null,
      allergies: formData.allergies.trim() || null,
      medical_history: formData.medical_history.trim() || null,
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {submitError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {submitError}
        </div>
      )}

      <Input
        label="Full Name"
        name="full_name"
        value={formData.full_name}
        onChange={handleChange}
        placeholder="e.g., Jane Doe"
        error={errors.full_name}
        required
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label="Date of Birth"
          name="date_of_birth"
          type="date"
          value={formData.date_of_birth}
          onChange={handleChange}
          error={errors.date_of_birth}
          required
        />

        <div>
          <label
            htmlFor="gender"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Gender<span className="ml-0.5 text-rose-500">*</span>
          </label>
          <select
            id="gender"
            name="gender"
            value={formData.gender}
            onChange={handleChange}
            className={`w-full rounded-lg border bg-white px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
              errors.gender
                ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-100'
                : 'border-slate-200 focus:border-teal-500 focus:ring-teal-100'
            }`}
          >
            <option value="">Select gender</option>
            <option value="Female">Female</option>
            <option value="Male">Male</option>
            <option value="Other">Other</option>
            <option value="Prefer not to say">Prefer not to say</option>
          </select>
          {errors.gender && <p className="mt-1 text-xs text-rose-600">{errors.gender}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label="Phone"
          name="phone"
          value={formData.phone}
          onChange={handleChange}
          placeholder="+1 (555) 010-0000"
          error={errors.phone}
          required
        />
        <Input
          label="Email"
          name="email"
          type="email"
          value={formData.email}
          onChange={handleChange}
          placeholder="patient@example.com"
          error={errors.email}
        />
      </div>

      <Input
        label="Address"
        name="address"
        value={formData.address}
        onChange={handleChange}
        placeholder="Street address, city"
      />

      <div>
        <label htmlFor="allergies" className="mb-1.5 block text-sm font-medium text-slate-700">
          Allergies
        </label>
        <textarea
          id="allergies"
          name="allergies"
          rows={2}
          value={formData.allergies}
          onChange={handleChange}
          placeholder="Known allergies (optional)"
          className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
        />
      </div>

      <div>
        <label htmlFor="medical_history" className="mb-1.5 block text-sm font-medium text-slate-700">
          Medical History
        </label>
        <textarea
          id="medical_history"
          name="medical_history"
          rows={2}
          value={formData.medical_history}
          onChange={handleChange}
          placeholder="Relevant past medical history (optional)"
          className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
        />
      </div>

      <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
        <Button variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : initialValues ? 'Update Patient' : 'Save Patient'}
        </Button>
      </div>
    </form>
  )
}

export default PatientForm
