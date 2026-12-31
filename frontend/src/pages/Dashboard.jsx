import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Users,
  ClipboardList,
  FileClock,
  Pill,
  Plus,
  Eye,
  Activity,
  Loader2,
  AlertCircle,
} from 'lucide-react'
import DashboardLayout from '../components/layout/DashboardLayout'
import StatCard from '../components/common/StatCard'
import DataTable from '../components/common/DataTable'
import StatusBadge from '../components/common/StatusBadge'
import Button from '../components/common/Button'
import Modal from '../components/common/Modal'
import ConsultationForm from '../components/forms/ConsultationForm'
import { useAuth } from '../hooks/useAuth'
import dashboardService from '../services/dashboardService'
import patientService from '../services/patientService'
import consultationService from '../services/consultationService'

function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

function formatDateTime(value) {
  if (!value) return '—'
  return new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function Dashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()

  const [summary, setSummary] = useState(null)
  const [patients, setPatients] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const fetchDashboard = useCallback(async () => {
    setIsLoading(true)
    setErrorMessage('')
    try {
      const [summaryData, patientsData] = await Promise.all([
        dashboardService.getSummary(),
        patientService.list({ skip: 0, limit: 100 }),
      ])
      setSummary(summaryData)
      setPatients(patientsData.items || [])
    } catch (err) {
      setErrorMessage(err.message || 'Failed to load dashboard data.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchDashboard()
  }, [fetchDashboard])

  const patientMap = Object.fromEntries(patients.map((p) => [p.id, p.full_name]))

  const handleCreateConsultation = async (payload) => {
    setIsSubmitting(true)
    setSubmitError('')
    try {
      const created = await consultationService.create(payload)
      setIsModalOpen(false)
      setSuccessMessage(`Consultation #${created.id} created successfully.`)
      await fetchDashboard()
    } catch (err) {
      setSubmitError(err.message || 'Failed to create consultation.')
    } finally {
      setIsSubmitting(false)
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
      header: 'Patient',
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
    {
      key: 'chief_complaint',
      header: 'Chief Complaint',
    },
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
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate('/consultations', { state: { viewConsultationId: row.id } })}
        >
          <Eye className="h-3.5 w-3.5" />
          View
        </Button>
      ),
    },
  ]

  return (
    <DashboardLayout title="Dashboard">
      <div className="space-y-6">
        {/* Welcome banner */}
        <section className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
              Welcome back, {user?.full_name || 'Doctor'}
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              Live clinical documentation overview connected to PostgreSQL.
            </p>
          </div>
          <Button variant="primary" size="lg" onClick={() => setIsModalOpen(true)}>
            <Plus className="h-4 w-4" />
            New Consultation
          </Button>
        </section>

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
          <div className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <Button variant="outline" size="sm" onClick={fetchDashboard}>
              Retry
            </Button>
          </div>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white py-16 text-sm text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-teal-600" />
            Loading live dashboard statistics...
          </div>
        ) : (
          <>
            {/* Stats cards */}
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                title="Total Patients"
                value={summary?.total_patients ?? 0}
                subtitle="PostgreSQL records"
                icon={Users}
                accent="teal"
              />
              <StatCard
                title="Total Consultations"
                value={summary?.total_consultations ?? 0}
                subtitle="Assigned to you"
                icon={ClipboardList}
                accent="blue"
              />
              <StatCard
                title="Notes Pending Approval"
                value={summary?.notes_pending_approval ?? 0}
                subtitle="Draft SOAP notes"
                icon={FileClock}
                accent="amber"
              />
              <StatCard
                title="Approved Prescriptions"
                value={summary?.approved_prescriptions_count ?? 0}
                subtitle="Signed & locked"
                icon={Pill}
                accent="emerald"
              />
            </section>

            {/* Recent Consultations + Recent Activity */}
            <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
              <div className="xl:col-span-2 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold text-slate-900">Recent Consultations</h3>
                  <Button variant="ghost" size="sm" onClick={() => navigate('/consultations')}>
                    View all
                  </Button>
                </div>
                <DataTable
                  columns={columns}
                  data={summary?.recent_consultations || []}
                  emptyTitle="No consultations yet"
                  emptyDescription="Create a consultation to see it listed here."
                />
              </div>

              <div className="space-y-3">
                <h3 className="text-base font-semibold text-slate-900">Recent Activity</h3>
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                  {summary?.recent_activity?.length ? (
                    <ul className="divide-y divide-slate-100">
                      {summary.recent_activity.map((item) => (
                        <li key={item.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
                            <Activity className="h-4 w-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-slate-900">
                              {item.action.replaceAll('_', ' ')}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {item.details || `${item.entity_type} #${item.entity_id}`}
                            </p>
                            <p className="mt-1 text-[11px] text-slate-400">
                              {formatDateTime(item.created_at)}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="py-6 text-center text-sm text-slate-500">
                      No recent activity recorded yet.
                    </p>
                  )}
                </div>
              </div>
            </section>
          </>
        )}
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false)
          setSubmitError('')
        }}
        title="New Consultation"
        subtitle="Create a new consultation saved in PostgreSQL."
      >
        <ConsultationForm
          patients={patients}
          doctorId={user?.id}
          onSubmit={handleCreateConsultation}
          onCancel={() => {
            setIsModalOpen(false)
            setSubmitError('')
          }}
          isSubmitting={isSubmitting}
          submitError={submitError}
        />
      </Modal>
    </DashboardLayout>
  )
}

export default Dashboard
