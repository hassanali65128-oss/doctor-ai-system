import { useCallback, useEffect, useState } from 'react'
import { Plus, Search, Eye, Pencil, Trash2, Loader2, AlertCircle } from 'lucide-react'
import DashboardLayout from '../components/layout/DashboardLayout'
import Button from '../components/common/Button'
import DataTable from '../components/common/DataTable'
import Modal from '../components/common/Modal'
import PatientForm from '../components/forms/PatientForm'
import patientService from '../services/patientService'
import { calculateAgeFromDob } from '../data/mockData'

function Patients() {
  const [patients, setPatients] = useState([])
  const [total, setTotal] = useState(0)
  const [searchQuery, setSearchQuery] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const [isFormModalOpen, setIsFormModalOpen] = useState(false)
  const [editingPatient, setEditingPatient] = useState(null)
  const [selectedPatient, setSelectedPatient] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')

  const fetchPatients = useCallback(async (search = '') => {
    setIsLoading(true)
    setErrorMessage('')
    try {
      const data = await patientService.list({ search: search.trim(), skip: 0, limit: 100 })
      setPatients(data.items || [])
      setTotal(data.total ?? 0)
    } catch (err) {
      setErrorMessage(err.message || 'Failed to load patients.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchPatients(searchQuery)
    }, 250)
    return () => clearTimeout(timer)
  }, [searchQuery, fetchPatients])

  const openCreateModal = () => {
    setEditingPatient(null)
    setSubmitError('')
    setIsFormModalOpen(true)
  }

  const openEditModal = (patient) => {
    setEditingPatient(patient)
    setSubmitError('')
    setIsFormModalOpen(true)
  }

  const handleSavePatient = async (payload) => {
    setIsSubmitting(true)
    setSubmitError('')
    try {
      if (editingPatient) {
        const updated = await patientService.update(editingPatient.id, payload)
        setSuccessMessage(`Updated patient "${updated.full_name}" (ID #${updated.id}).`)
      } else {
        const created = await patientService.create(payload)
        setSuccessMessage(`Created patient "${created.full_name}" (ID #${created.id}) in PostgreSQL.`)
      }
      setIsFormModalOpen(false)
      setEditingPatient(null)
      await fetchPatients(searchQuery)
    } catch (err) {
      setSubmitError(err.message || 'Failed to save patient.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDeletePatient = async (patient) => {
    const confirmed = window.confirm(
      `Attempt to remove "${patient.full_name}" (ID #${patient.id})? Patients with linked medical records are protected and cannot be deleted.`,
    )
    if (!confirmed) return
    setErrorMessage('')
    setSuccessMessage('')
    try {
      await patientService.remove(patient.id)
      setSuccessMessage(`Deleted patient "${patient.full_name}" (ID #${patient.id}).`)
      await fetchPatients(searchQuery)
    } catch (err) {
      setErrorMessage(err.message || 'Could not delete patient.')
    }
  }

  const columns = [
    {
      key: 'id',
      header: 'Patient ID',
      cellClassName: 'font-mono text-xs text-slate-500 whitespace-nowrap',
      render: (row) => `#${row.id}`,
    },
    {
      key: 'full_name',
      header: 'Patient Name',
      render: (row) => <span className="font-medium text-slate-900">{row.full_name}</span>,
    },
    {
      key: 'age',
      header: 'Age',
      cellClassName: 'whitespace-nowrap',
      render: (row) => calculateAgeFromDob(row.date_of_birth),
    },
    { key: 'gender', header: 'Gender', cellClassName: 'whitespace-nowrap' },
    { key: 'phone', header: 'Phone', cellClassName: 'whitespace-nowrap text-slate-600' },
    {
      key: 'action',
      header: 'Action',
      className: 'text-right',
      cellClassName: 'text-right whitespace-nowrap',
      render: (row) => (
        <div className="inline-flex items-center gap-1.5">
          <Button variant="outline" size="sm" onClick={() => setSelectedPatient(row)}>
            <Eye className="h-3.5 w-3.5" />
            View
          </Button>
          <Button variant="outline" size="sm" onClick={() => openEditModal(row)}>
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleDeletePatient(row)}>
            <Trash2 className="h-3.5 w-3.5 text-rose-600" />
          </Button>
        </div>
      ),
    },
  ]

  return (
    <DashboardLayout title="Patients">
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Patient Directory</h2>
            <p className="mt-1 text-sm text-slate-500">
              Live patient records stored in PostgreSQL.
            </p>
          </div>
          <Button variant="primary" onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Add Patient
          </Button>
        </div>

        {successMessage && (
          <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
            <span>{successMessage}</span>
            <button
              type="button"
              onClick={() => setSuccessMessage('')}
              className="text-xs font-medium underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {errorMessage && (
          <div className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage('')}
              className="text-xs font-medium underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Search toolbar */}
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search by ID, name, phone, or email..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
            />
          </div>
          <p className="text-xs text-slate-500">
            Showing <span className="font-semibold text-slate-700">{patients.length}</span> of{' '}
            <span className="font-semibold text-slate-700">{total}</span> patients
          </p>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white py-14 text-sm text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-teal-600" />
            Loading patients from backend...
          </div>
        ) : (
          <DataTable
            columns={columns}
            data={patients}
            emptyTitle="No patients found"
            emptyDescription={
              searchQuery
                ? 'Try clearing your search filter.'
                : 'Click "Add Patient" to create the first patient record.'
            }
          />
        )}
      </div>

      {/* Add / Edit Patient Modal */}
      <Modal
        isOpen={isFormModalOpen}
        onClose={() => {
          setIsFormModalOpen(false)
          setEditingPatient(null)
          setSubmitError('')
        }}
        title={editingPatient ? `Edit Patient #${editingPatient.id}` : 'Add Patient'}
        subtitle={
          editingPatient
            ? 'Update patient details in PostgreSQL.'
            : 'Create a new patient record in PostgreSQL.'
        }
      >
        <PatientForm
          key={editingPatient?.id || 'new'}
          initialValues={editingPatient}
          onSubmit={handleSavePatient}
          onCancel={() => {
            setIsFormModalOpen(false)
            setEditingPatient(null)
            setSubmitError('')
          }}
          isSubmitting={isSubmitting}
          submitError={submitError}
        />
      </Modal>

      {/* View Patient Details Modal */}
      <Modal
        isOpen={Boolean(selectedPatient)}
        onClose={() => setSelectedPatient(null)}
        title={selectedPatient ? selectedPatient.full_name : 'Patient Details'}
        subtitle={selectedPatient ? `Patient ID: #${selectedPatient.id}` : ''}
      >
        {selectedPatient && (
          <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Date of Birth</dt>
              <dd className="mt-1 text-slate-900">{selectedPatient.date_of_birth}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Age / Gender</dt>
              <dd className="mt-1 text-slate-900">
                {calculateAgeFromDob(selectedPatient.date_of_birth)} yrs &bull; {selectedPatient.gender}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Phone</dt>
              <dd className="mt-1 text-slate-900">{selectedPatient.phone}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Email</dt>
              <dd className="mt-1 text-slate-900">{selectedPatient.email || '—'}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Address</dt>
              <dd className="mt-1 text-slate-900">{selectedPatient.address || '—'}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Allergies</dt>
              <dd className="mt-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900">
                {selectedPatient.allergies || 'None reported'}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Medical History</dt>
              <dd className="mt-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-700">
                {selectedPatient.medical_history || 'None recorded'}
              </dd>
            </div>
          </dl>
        )}
      </Modal>
    </DashboardLayout>
  )
}

export default Patients
