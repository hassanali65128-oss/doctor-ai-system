import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Plus, Search, Eye, Loader2, AlertCircle } from 'lucide-react'
import DashboardLayout from '../components/layout/DashboardLayout'
import Button from '../components/common/Button'
import DataTable from '../components/common/DataTable'
import StatusBadge from '../components/common/StatusBadge'
import Modal from '../components/common/Modal'
import ConsultationForm from '../components/forms/ConsultationForm'
import RecordingWorkflow from '../components/consultations/RecordingWorkflow'
import { useAuth } from '../hooks/useAuth'
import consultationService from '../services/consultationService'
import patientService from '../services/patientService'

function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

function Consultations() {
  const { user } = useAuth()
  const location = useLocation()

  const [consultations, setConsultations] = useState([])
  const [patients, setPatients] = useState([])
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const [isNewModalOpen, setIsNewModalOpen] = useState(false)
  const [selectedConsultation, setSelectedConsultation] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')

  const fetchData = useCallback(async () => {
    setIsLoading(true)
    setErrorMessage('')
    try {
      const [consData, patientsData] = await Promise.all([
        consultationService.list({ status: statusFilter || undefined, skip: 0, limit: 100 }),
        patientService.list({ skip: 0, limit: 100 }),
      ])
      const items = consData.items || []
      setConsultations(items)
      setPatients(patientsData.items || [])

      const viewId = location.state?.viewConsultationId
      if (viewId) {
        const match = items.find((c) => c.id === viewId)
        if (match) setSelectedConsultation(match)
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to load consultations.')
    } finally {
      setIsLoading(false)
    }
  }, [statusFilter, location.state])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const patientMap = useMemo(
    () => Object.fromEntries(patients.map((p) => [p.id, p.full_name])),
    [patients],
  )

  const filteredConsultations = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    if (!query) return consultations
    return consultations.filter((item) => {
      const patientName = (patientMap[item.patient_id] || '').toLowerCase()
      return (
        String(item.id).includes(query) ||
        patientName.includes(query) ||
        item.chief_complaint.toLowerCase().includes(query) ||
        item.status.toLowerCase().includes(query)
      )
    })
  }, [consultations, patientMap, searchQuery])

  const handleCreateConsultation = async (payload) => {
    setIsSubmitting(true)
    setSubmitError('')
    try {
      const created = await consultationService.create(payload)
      setIsNewModalOpen(false)
      setSuccessMessage(`Created consultation #${created.id} in PostgreSQL.`)
      await fetchData()
    } catch (err) {
      setSubmitError(err.message || 'Failed to create consultation.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleStatusChange = async (consultationId, nextStatus) => {
    setErrorMessage('')
    setSuccessMessage('')
    try {
      const updated = await consultationService.updateStatus(consultationId, nextStatus)
      setSelectedConsultation(updated)
      setSuccessMessage(`Consultation #${consultationId} status updated to ${updated.status}.`)
      await fetchData()
    } catch (err) {
      setErrorMessage(err.message || 'Failed to update consultation status.')
    }
  }

  const columns = [
    {
      key: 'id',
      header: 'ID',
      cellClassName: 'font-mono text-xs text-slate-500 whitespace-nowrap',
      render: (row) => `#${row.id}`,
    },
    {
      key: 'patient_id',
      header: 'Patient Name',
      render: (row) => (
        <span className="font-medium text-slate-900">
          {patientMap[row.patient_id] || `Patient #${row.patient_id}`}
        </span>
      ),
    },
    {
      key: 'consultation_date',
      header: 'Date',
      cellClassName: 'whitespace-nowrap text-slate-600',
      render: (row) => formatDate(row.consultation_date),
    },
    { key: 'chief_complaint', header: 'Chief Complaint' },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'action',
      header: 'Action',
      className: 'text-right',
      cellClassName: 'text-right whitespace-nowrap',
      render: (row) => (
        <Button variant="outline" size="sm" onClick={() => setSelectedConsultation(row)}>
          <Eye className="h-3.5 w-3.5" />
          View
        </Button>
      ),
    },
  ]

  return (
    <DashboardLayout title="Consultations">
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Consultations</h2>
            <p className="mt-1 text-sm text-slate-500">
              Manage live doctor–patient consultations from PostgreSQL.
            </p>
          </div>
          <Button
            variant="primary"
            onClick={() => {
              setSubmitError('')
              setIsNewModalOpen(true)
            }}
          >
            <Plus className="h-4 w-4" />
            New Consultation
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

        {/* Filters */}
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search by patient, complaint, or ID..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter by status"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
          >
            <option value="">All Statuses</option>
            <option value="created">Created</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
          </select>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white py-14 text-sm text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-teal-600" />
            Loading consultations from backend...
          </div>
        ) : (
          <DataTable
            columns={columns}
            data={filteredConsultations}
            emptyTitle="No consultations found"
            emptyDescription="Create a new consultation to get started."
          />
        )}
      </div>

      {/* New Consultation Modal */}
      <Modal
        isOpen={isNewModalOpen}
        onClose={() => {
          setIsNewModalOpen(false)
          setSubmitError('')
        }}
        title="New Consultation"
        subtitle="Select a patient and enter the chief complaint."
      >
        <ConsultationForm
          patients={patients}
          doctorId={user?.id}
          onSubmit={handleCreateConsultation}
          onCancel={() => {
            setIsNewModalOpen(false)
            setSubmitError('')
          }}
          isSubmitting={isSubmitting}
          submitError={submitError}
        />
      </Modal>

      {/* View Consultation Modal */}
      <Modal
        isOpen={Boolean(selectedConsultation)}
        onClose={() => setSelectedConsultation(null)}
        title={selectedConsultation ? `Consultation #${selectedConsultation.id}` : 'Consultation'}
        subtitle="Consultation record details"
      >
        {selectedConsultation && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
              <div>
                <p className="font-semibold text-slate-900">
                  {patientMap[selectedConsultation.patient_id] ||
                    `Patient #${selectedConsultation.patient_id}`}
                </p>
                <p className="text-xs text-slate-500">
                  {formatDate(selectedConsultation.consultation_date)}
                </p>
              </div>
              <StatusBadge status={selectedConsultation.status} />
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Chief Complaint
              </p>
              <p className="mt-1 text-slate-900">{selectedConsultation.chief_complaint}</p>
            </div>

            <RecordingWorkflow
              key={selectedConsultation.id}
              consultationId={selectedConsultation.id}
              doctorId={user?.id}
            />

            {selectedConsultation.status !== 'completed' && (
              <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-4">
                {selectedConsultation.status === 'created' && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleStatusChange(selectedConsultation.id, 'in_progress')}
                  >
                    Mark In Progress
                  </Button>
                )}
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => handleStatusChange(selectedConsultation.id, 'completed')}
                >
                  Mark Completed
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </DashboardLayout>
  )
}

export default Consultations
