import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Eye,
  Plus,
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  Pill,
  Loader2,
  AlertCircle,
  Download,
  Save,
  Trash2,
} from 'lucide-react'
import DashboardLayout from '../components/layout/DashboardLayout'
import DataTable from '../components/common/DataTable'
import StatusBadge from '../components/common/StatusBadge'
import Button from '../components/common/Button'
import Modal from '../components/common/Modal'
import Input from '../components/common/Input'
import { useAuth } from '../hooks/useAuth'
import prescriptionService from '../services/prescriptionService'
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

const emptyItem = {
  medicine_name: '',
  strength: '',
  dosage: '',
  frequency: '',
  duration: '',
  route: '',
  quantity: '',
  additional_instructions: '',
}

function Prescriptions() {
  const { user } = useAuth()
  const [prescriptions, setPrescriptions] = useState([])
  const [consultations, setConsultations] = useState([])
  const [patients, setPatients] = useState([])
  const [selectedRx, setSelectedRx] = useState(null)

  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [consultationId, setConsultationId] = useState('')
  const [instructions, setInstructions] = useState('')
  const [itemForm, setItemForm] = useState(emptyItem)
  const [editingItems, setEditingItems] = useState(false)
  const [itemRows, setItemRows] = useState([])

  const fetchData = useCallback(async () => {
    setIsLoading(true)
    setErrorMessage('')
    try {
      const [rxData, consData, patientsData] = await Promise.all([
        prescriptionService.list({ skip: 0, limit: 100 }),
        consultationService.list({ skip: 0, limit: 100 }),
        patientService.list({ skip: 0, limit: 100 }),
      ])
      setPrescriptions(rxData || [])
      setConsultations(consData.items || [])
      setPatients(patientsData.items || [])
    } catch (err) {
      setErrorMessage(err.message || 'Failed to load prescriptions.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const patientMap = useMemo(
    () => Object.fromEntries(patients.map((p) => [p.id, p.full_name])),
    [patients],
  )

  const handleCreatePrescription = async (event) => {
    event.preventDefault()
    setFormError('')
    const selectedCon = consultations.find((c) => String(c.id) === String(consultationId))
    if (!selectedCon) {
      setFormError('Please select a consultation.')
      return
    }
    if (!itemForm.medicine_name.trim() || !itemForm.dosage.trim() || !itemForm.frequency.trim()) {
      setFormError('Medicine name, dosage, and frequency are required.')
      return
    }

    setIsSubmitting(true)
    try {
      const created = await prescriptionService.create({
        consultation_id: selectedCon.id,
        doctor_id: Number(user.id),
        patient_id: selectedCon.patient_id,
        status: 'draft',
        instructions: instructions.trim() || null,
        items: [
          {
            medicine_name: itemForm.medicine_name.trim(),
            strength: itemForm.strength.trim() || null,
            dosage: itemForm.dosage.trim(),
            frequency: itemForm.frequency.trim(),
            duration: itemForm.duration.trim() || null,
            route: itemForm.route.trim() || null,
            quantity: itemForm.quantity.trim() || null,
            additional_instructions: itemForm.additional_instructions.trim() || null,
          },
        ],
      })
      setIsCreateOpen(false)
      setConsultationId('')
      setInstructions('')
      setItemForm(emptyItem)
      setSuccessMessage(`Created prescription draft #${created.id}.`)
      await fetchData()
    } catch (err) {
      setFormError(err.message || 'Failed to create prescription draft.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleApprove = async (rxId) => {
    if (!window.confirm(`Approve prescription #${rxId}? It will be locked from further edits.`)) return
    setIsSubmitting(true)
    setErrorMessage('')
    try {
      const updated = await prescriptionService.approve(rxId)
      setSelectedRx(updated)
      setSuccessMessage(`Prescription #${updated.id} approved.`)
      await fetchData()
    } catch (err) {
      setErrorMessage(err.message || 'Failed to approve prescription.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleCancel = async (rxId) => {
    if (!window.confirm(`Cancel prescription #${rxId}? The record will be preserved as cancelled.`)) return
    setIsSubmitting(true)
    setErrorMessage('')
    try {
      const updated = await prescriptionService.cancel(rxId)
      setSelectedRx(updated)
      setSuccessMessage(`Prescription #${updated.id} cancelled.`)
      await fetchData()
    } catch (err) {
      setErrorMessage(err.message || 'Failed to cancel prescription.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDownloadPdf = async (rxId) => {
    setErrorMessage('')
    try {
      const blob = await prescriptionService.downloadPdf(rxId)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `prescription-${rxId}.pdf`
      link.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      setErrorMessage(err.message || 'Could not generate the prescription PDF.')
    }
  }

  const saveMedicationRows = async () => {
    if (!selectedRx) return
    setIsSubmitting(true)
    setErrorMessage('')
    try {
      for (const row of itemRows) {
        if (!row.medicine_name?.trim() || !row.dosage?.trim() || !row.frequency?.trim()) {
          throw new Error('Medicine name, dosage, and frequency are required for each medication row.')
        }
        const values = Object.fromEntries(['medicine_name', 'strength', 'dosage', 'frequency', 'duration', 'route', 'quantity', 'additional_instructions'].map((key) => [key, row[key]?.trim() || null]))
        if (row.id) await prescriptionService.updateItem(selectedRx.id, row.id, values)
        else await prescriptionService.addItem(selectedRx.id, values)
      }
      const updated = await prescriptionService.getById(selectedRx.id)
      setSelectedRx(updated)
      setItemRows(updated.items || [])
      setEditingItems(false)
      setSuccessMessage(`Saved medication draft #${updated.id}.`)
      await fetchData()
    } catch (err) {
      setErrorMessage(err.message || 'Could not save medication details.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const removeMedication = async (itemId) => {
    if (!itemId) {
      setItemRows((rows) => rows.filter((row) => row.id))
      return
    }
    setIsSubmitting(true)
    try {
      await prescriptionService.deleteItem(selectedRx.id, itemId)
      const updated = await prescriptionService.getById(selectedRx.id)
      setSelectedRx(updated)
      setItemRows(updated.items || [])
    } catch (err) {
      setErrorMessage(err.message || 'Could not remove medication.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const columns = [
    {
      key: 'id',
      header: 'Rx ID',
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
      key: 'created_at',
      header: 'Date',
      cellClassName: 'whitespace-nowrap text-slate-600',
      render: (row) => formatDate(row.created_at),
    },
    {
      key: 'medicineCount',
      header: 'Medicines',
      render: (row) => (
        <span className="inline-flex items-center gap-1.5 text-slate-700">
          <Pill className="h-3.5 w-3.5 text-teal-600" />
          {row.items?.length || 0} {(row.items?.length || 0) === 1 ? 'item' : 'items'}
        </span>
      ),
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
        <Button variant="outline" size="sm" onClick={() => setSelectedRx(row)}>
          <Eye className="h-3.5 w-3.5" />
          View
        </Button>
      ),
    },
  ]

  const itemColumns = [
    {
      key: 'medicine_name',
      header: 'Medicine Name',
      render: (item) => <span className="font-medium text-slate-900">{item.medicine_name}</span>,
    },
    { key: 'strength', header: 'Strength', render: (item) => item.strength || '—' },
    { key: 'dosage', header: 'Dosage' },
    { key: 'frequency', header: 'Frequency' },
    { key: 'duration', header: 'Duration', render: (item) => item.duration || '—' },
    { key: 'route', header: 'Route', render: (item) => item.route || '—' },
    {
      key: 'additional_instructions',
      header: 'Additional Instructions',
      render: (item) => item.additional_instructions || '—',
    },
  ]

  return (
    <DashboardLayout title="Prescriptions">
      {!selectedRx ? (
        <div className="space-y-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Prescriptions</h2>
              <p className="mt-1 text-sm text-slate-500">
                Create, review, approve, and manage prescriptions stored in PostgreSQL.
              </p>
            </div>
            <Button
              variant="primary"
              onClick={() => {
                setFormError('')
                setIsCreateOpen(true)
              }}
            >
              <Plus className="h-4 w-4" />
              New Prescription Draft
            </Button>
          </div>

          {successMessage && (
            <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
              <span>{successMessage}</span>
              <button type="button" onClick={() => setSuccessMessage('')} className="text-xs font-medium underline cursor-pointer">
                Dismiss
              </button>
            </div>
          )}

          {errorMessage && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {isLoading ? (
            <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white py-14 text-sm text-slate-500">
              <Loader2 className="mr-2 h-5 w-5 animate-spin text-teal-600" />
              Loading prescriptions...
            </div>
          ) : (
            <DataTable
              columns={columns}
              data={prescriptions}
              emptyTitle="No prescriptions yet"
              emptyDescription='Click "New Prescription Draft" to create one.'
            />
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button variant="outline" size="sm" onClick={() => setSelectedRx(null)}>
              <ArrowLeft className="h-4 w-4" />
              Back to Prescriptions
            </Button>
            <div className="flex items-center gap-2">
              <StatusBadge status={selectedRx.status} />
              <Button variant="outline" size="sm" onClick={() => handleDownloadPdf(selectedRx.id)}>
                <Download className="h-4 w-4" /> PDF
              </Button>
              {selectedRx.status === 'draft' && !editingItems && <Button variant="outline" size="sm" onClick={() => { setItemRows(selectedRx.items || []); setEditingItems(true) }}>Edit medications</Button>}
              {selectedRx.status === 'draft' && editingItems && <Button variant="primary" size="sm" disabled={isSubmitting} onClick={saveMedicationRows}><Save className="h-4 w-4" /> Save draft</Button>}
              {selectedRx.status === 'draft' && (
                <Button variant="primary" size="sm" disabled={isSubmitting} onClick={() => handleApprove(selectedRx.id)}>
                  Approve
                </Button>
              )}
              {selectedRx.status !== 'cancelled' && (
                <Button variant="danger" size="sm" disabled={isSubmitting} onClick={() => handleCancel(selectedRx.id)}>
                  Cancel Rx
                </Button>
              )}
            </div>
          </div>

          {successMessage && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
              {successMessage}
            </div>
          )}

          {errorMessage && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800">
              {errorMessage}
            </div>
          )}

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <p className="font-mono text-xs text-slate-500">
              Rx #{selectedRx.id} &bull; Consultation #{selectedRx.consultation_id}
            </p>
            <h2 className="mt-1 text-xl font-bold text-slate-900">
              {patientMap[selectedRx.patient_id] || `Patient #${selectedRx.patient_id}`}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Created: {formatDate(selectedRx.created_at)}
              {selectedRx.approved_at && ` • Approved: ${formatDate(selectedRx.approved_at)}`}
            </p>

            {selectedRx.status === 'draft' ? (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <p><strong>DRAFT STATUS:</strong> Requires licensed doctor review and approval.</p>
              </div>
            ) : selectedRx.status === 'approved' ? (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <p><strong>APPROVED:</strong> Locked against silent modification.</p>
              </div>
            ) : null}

            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
              <span className="font-medium text-slate-900">General Instructions: </span>
              {selectedRx.instructions || '—'}
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-base font-semibold text-slate-900">
              Medication Items ({selectedRx.items?.length || 0})
            </h3>
            {editingItems ? <div className="space-y-3">{itemRows.map((row, index) => <div key={row.id || `new-${index}`} className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-2 lg:grid-cols-4">{[['medicine_name', 'Medicine'], ['strength', 'Strength'], ['dosage', 'Dosage'], ['route', 'Route'], ['frequency', 'Frequency'], ['duration', 'Duration'], ['quantity', 'Quantity'], ['additional_instructions', 'Additional instructions']].map(([key, label]) => <label key={key} className="text-xs font-medium text-slate-600">{label}<input value={row[key] || ''} onChange={(event) => setItemRows((rows) => rows.map((item, i) => i === index ? { ...item, [key]: event.target.value } : item))} className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm text-slate-900" /></label>)}<Button variant="danger" size="sm" disabled={isSubmitting} onClick={() => removeMedication(row.id)}><Trash2 className="h-4 w-4" /> Remove</Button></div>)}<Button variant="outline" size="sm" onClick={() => setItemRows((rows) => [...rows, { ...emptyItem }])}>Add medication row</Button></div> : <DataTable columns={itemColumns} data={selectedRx.items || []} emptyTitle="No medicines listed" emptyDescription="No explicit medication order was found. Please enter or verify medication details." />}
          </div>
        </div>
      )}

      {/* Create Prescription Modal */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title="New Prescription Draft"
        subtitle="Creates a draft prescription with an initial medication item."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleCreatePrescription} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          )}

          <div>
            <label htmlFor="rx-consultation" className="mb-1.5 block text-sm font-medium text-slate-700">
              Consultation<span className="ml-0.5 text-rose-500">*</span>
            </label>
            <select
              id="rx-consultation"
              value={consultationId}
              onChange={(event) => setConsultationId(event.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
            >
              <option value="">Select a consultation</option>
              {consultations.map((con) => (
                <option key={con.id} value={con.id}>
                  #{con.id} — {patientMap[con.patient_id] || `Patient #${con.patient_id}`} ({con.chief_complaint})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Medicine Name"
              name="medicine_name"
              value={itemForm.medicine_name}
              onChange={(e) => setItemForm((p) => ({ ...p, medicine_name: e.target.value }))}
              placeholder="e.g., Cetirizine"
              required
            />
            <Input
              label="Strength"
              name="strength"
              value={itemForm.strength}
              onChange={(e) => setItemForm((p) => ({ ...p, strength: e.target.value }))}
              placeholder="e.g., 10mg"
            />
            <Input
              label="Dosage"
              name="dosage"
              value={itemForm.dosage}
              onChange={(e) => setItemForm((p) => ({ ...p, dosage: e.target.value }))}
              placeholder="e.g., 1 tablet"
              required
            />
            <Input
              label="Frequency"
              name="frequency"
              value={itemForm.frequency}
              onChange={(e) => setItemForm((p) => ({ ...p, frequency: e.target.value }))}
              placeholder="e.g., Once daily"
              required
            />
            <Input
              label="Duration"
              name="duration"
              value={itemForm.duration}
              onChange={(e) => setItemForm((p) => ({ ...p, duration: e.target.value }))}
              placeholder="e.g., 5 days"
            />
            <Input
              label="Route"
              name="route"
              value={itemForm.route}
              onChange={(e) => setItemForm((p) => ({ ...p, route: e.target.value }))}
              placeholder="e.g., Oral"
            />
          </div>

          <Input
            label="Additional Instructions"
            name="additional_instructions"
            value={itemForm.additional_instructions}
            onChange={(e) => setItemForm((p) => ({ ...p, additional_instructions: e.target.value }))}
            placeholder="Optional medication instructions"
          />

          <div>
            <label htmlFor="rx-instructions" className="mb-1.5 block text-sm font-medium text-slate-700">
              General Prescription Instructions
            </label>
            <textarea
              id="rx-instructions"
              rows={2}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Optional follow-up or general instructions"
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
            <Button variant="outline" onClick={() => setIsCreateOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={isSubmitting}>
              {isSubmitting ? 'Creating...' : 'Create Prescription Draft'}
            </Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  )
}

export default Prescriptions
