import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Eye,
  Plus,
  AlertTriangle,
  CheckCircle2,
  ArrowLeft,
  Loader2,
  AlertCircle,
} from 'lucide-react'
import DashboardLayout from '../components/layout/DashboardLayout'
import DataTable from '../components/common/DataTable'
import StatusBadge from '../components/common/StatusBadge'
import Button from '../components/common/Button'
import Modal from '../components/common/Modal'
import { useAuth } from '../hooks/useAuth'
import clinicalNoteService from '../services/clinicalNoteService'
import consultationService from '../services/consultationService'
import patientService from '../services/patientService'

const soapSections = [
  { key: 'subjective', label: 'Subjective', badge: 'S', accent: 'bg-teal-50 text-teal-700 border-teal-200' },
  { key: 'objective', label: 'Objective', badge: 'O', accent: 'bg-blue-50 text-blue-700 border-blue-200' },
  { key: 'assessment', label: 'Assessment', badge: 'A', accent: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { key: 'plan', label: 'Plan', badge: 'P', accent: 'bg-slate-100 text-slate-700 border-slate-200' },
]

function formatDateTime(value) {
  if (!value) return '—'
  return new Date(value).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function ClinicalNotes() {
  const { user } = useAuth()
  const [notes, setNotes] = useState([])
  const [consultations, setConsultations] = useState([])
  const [patients, setPatients] = useState([])
  const [selectedNote, setSelectedNote] = useState(null)

  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [draftForm, setDraftForm] = useState({
    consultation_id: '',
    subjective: '',
    objective: '',
    assessment: '',
    plan: '',
  })

  const [editDraft, setEditDraft] = useState(null)

  const fetchData = useCallback(async () => {
    setIsLoading(true)
    setErrorMessage('')
    try {
      const [notesData, consData, patientsData] = await Promise.all([
        clinicalNoteService.list({ skip: 0, limit: 100 }),
        consultationService.list({ skip: 0, limit: 100 }),
        patientService.list({ skip: 0, limit: 100 }),
      ])
      setNotes(notesData || [])
      setConsultations(consData.items || [])
      setPatients(patientsData.items || [])
    } catch (err) {
      setErrorMessage(err.message || 'Failed to load clinical notes.')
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
  const consultationMap = useMemo(
    () => Object.fromEntries(consultations.map((c) => [c.id, c])),
    [consultations],
  )

  const getPatientNameForNote = (note) => {
    const con = consultationMap[note.consultation_id]
    if (!con) return `Consultation #${note.consultation_id}`
    return patientMap[con.patient_id] || `Patient #${con.patient_id}`
  }

  const handleCreateDraft = async (event) => {
    event.preventDefault()
    setFormError('')
    if (!draftForm.consultation_id) {
      setFormError('Please select a consultation.')
      return
    }
    setIsSubmitting(true)
    try {
      const created = await clinicalNoteService.create({
        consultation_id: Number(draftForm.consultation_id),
        doctor_id: Number(user.id),
        subjective: draftForm.subjective,
        objective: draftForm.objective,
        assessment: draftForm.assessment,
        plan: draftForm.plan,
        status: 'draft',
      })
      setIsCreateOpen(false)
      setDraftForm({ consultation_id: '', subjective: '', objective: '', assessment: '', plan: '' })
      setSuccessMessage(`Created SOAP note draft #${created.id}.`)
      await fetchData()
    } catch (err) {
      setFormError(err.message || 'Failed to create clinical note draft.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSaveDraftUpdate = async () => {
    if (!selectedNote || !editDraft) return
    setIsSubmitting(true)
    setErrorMessage('')
    try {
      const updated = await clinicalNoteService.update(selectedNote.id, editDraft)
      setSelectedNote(updated)
      setEditDraft(null)
      setSuccessMessage(`Saved changes to draft note #${updated.id}.`)
      await fetchData()
    } catch (err) {
      setErrorMessage(err.message || 'Failed to update note draft.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleApproveNote = async (noteId) => {
    const confirmed = window.confirm(
      `Approve clinical note #${noteId}? Once approved, it will be locked and cannot be silently overwritten.`,
    )
    if (!confirmed) return
    setIsSubmitting(true)
    setErrorMessage('')
    try {
      const approved = await clinicalNoteService.approve(noteId)
      setSelectedNote(approved)
      setEditDraft(null)
      setSuccessMessage(`Clinical note #${approved.id} approved and locked.`)
      await fetchData()
    } catch (err) {
      setErrorMessage(err.message || 'Failed to approve clinical note.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleRegenerateNote = async (note) => {
    if (!note.source_transcript_id) return
    setIsSubmitting(true)
    setErrorMessage('')
    try {
      const generated = await clinicalNoteService.regenerate(note.source_transcript_id)
      setSelectedNote(generated.clinical_note)
      setEditDraft(null)
      setSuccessMessage(`Created new SOAP draft #${generated.clinical_note.id}; earlier versions are preserved.`)
      await fetchData()
    } catch (err) {
      setErrorMessage(err.message || 'Could not regenerate the SOAP draft.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const columns = [
    {
      key: 'id',
      header: 'Note ID',
      cellClassName: 'font-mono text-xs text-slate-500 whitespace-nowrap',
      render: (row) => `#${row.id}`,
    },
    {
      key: 'patient',
      header: 'Patient',
      render: (row) => <span className="font-medium text-slate-900">{getPatientNameForNote(row)}</span>,
    },
    {
      key: 'consultation_id',
      header: 'Consultation',
      cellClassName: 'font-mono text-xs text-slate-600 whitespace-nowrap',
      render: (row) => `#${row.consultation_id}`,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'updated_at',
      header: 'Last Updated',
      cellClassName: 'whitespace-nowrap text-slate-500 text-xs',
      render: (row) => formatDateTime(row.updated_at),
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
          onClick={() => {
            setSelectedNote(row)
            setEditDraft(null)
          }}
        >
          <Eye className="h-3.5 w-3.5" />
          View
        </Button>
      ),
    },
  ]

  return (
    <DashboardLayout title="Clinical Notes">
      {!selectedNote ? (
        <div className="space-y-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Clinical Notes (SOAP)</h2>
              <p className="mt-1 text-sm text-slate-500">
                Create, review, and approve structured SOAP notes stored in PostgreSQL.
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
              New Note Draft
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
              Loading clinical notes...
            </div>
          ) : (
            <DataTable
              columns={columns}
              data={notes}
              emptyTitle="No clinical notes yet"
              emptyDescription='Click "New Note Draft" to create a SOAP note for a consultation.'
            />
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSelectedNote(null)
                setEditDraft(null)
              }}
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Notes List
            </Button>

            <div className="flex items-center gap-2">
              <StatusBadge status={selectedNote.status} />
              {selectedNote.source_transcript_id && <Button variant="outline" size="sm" disabled={isSubmitting} onClick={() => handleRegenerateNote(selectedNote)}>Regenerate</Button>}
              {selectedNote.status === 'draft' && !editDraft && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setEditDraft({
                        subjective: selectedNote.subjective,
                        objective: selectedNote.objective,
                        assessment: selectedNote.assessment,
                        plan: selectedNote.plan,
                      })
                    }
                  >
                    Edit Draft
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={isSubmitting}
                    onClick={() => handleApproveNote(selectedNote.id)}
                  >
                    Approve Note
                  </Button>
                </>
              )}
              {editDraft && (
                <>
                  <Button variant="outline" size="sm" onClick={() => setEditDraft(null)}>
                    Cancel
                  </Button>
                  <Button variant="primary" size="sm" disabled={isSubmitting} onClick={handleSaveDraftUpdate}>
                    {isSubmitting ? 'Saving...' : 'Save Changes'}
                  </Button>
                </>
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
              Note #{selectedNote.id} &bull; Consultation #{selectedNote.consultation_id}
            </p>
            <h2 className="mt-1 text-xl font-bold text-slate-900">
              {getPatientNameForNote(selectedNote)}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Last updated: {formatDateTime(selectedNote.updated_at)}
              {selectedNote.approved_at && ` • Approved: ${formatDateTime(selectedNote.approved_at)}`}
            </p>

            {selectedNote.status === 'draft' ? (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <p>This note is a <strong>DRAFT</strong> and requires physician approval before finalization.</p>
              </div>
            ) : (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <p>This note is <strong>APPROVED</strong> and locked against silent modification.</p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {soapSections.map(({ key, label, badge, accent }) => (
              <section key={key} className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="mb-3 flex items-center gap-2.5">
                  <span className={`flex h-7 w-7 items-center justify-center rounded-md border text-xs font-bold ${accent}`}>
                    {badge}
                  </span>
                  <h3 className="text-base font-semibold text-slate-900">{label}</h3>
                </div>
                {editDraft ? (
                  <textarea
                    rows={4}
                    value={editDraft[key]}
                    onChange={(event) =>
                      setEditDraft((prev) => ({ ...prev, [key]: event.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
                  />
                ) : (
                  <p className="text-sm leading-relaxed text-slate-700 whitespace-pre-line">
                    {selectedNote[key] || '—'}
                  </p>
                )}
              </section>
            ))}
          </div>
        </div>
      )}

      {/* Create SOAP Draft Modal */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title="New Clinical Note Draft"
        subtitle="Creates a draft SOAP note linked to one of your consultations."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleCreateDraft} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          )}

          <div>
            <label htmlFor="note-consultation" className="mb-1.5 block text-sm font-medium text-slate-700">
              Consultation<span className="ml-0.5 text-rose-500">*</span>
            </label>
            <select
              id="note-consultation"
              value={draftForm.consultation_id}
              onChange={(event) =>
                setDraftForm((prev) => ({ ...prev, consultation_id: event.target.value }))
              }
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

          {soapSections.map(({ key, label }) => (
            <div key={key}>
              <label htmlFor={`draft-${key}`} className="mb-1.5 block text-sm font-medium text-slate-700">
                {label}
              </label>
              <textarea
                id={`draft-${key}`}
                rows={2}
                value={draftForm[key]}
                onChange={(event) =>
                  setDraftForm((prev) => ({ ...prev, [key]: event.target.value }))
                }
                placeholder={`Enter ${label.toLowerCase()} findings...`}
                className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-100"
              />
            </div>
          ))}

          <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
            <Button variant="outline" onClick={() => setIsCreateOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={isSubmitting}>
              {isSubmitting ? 'Creating...' : 'Create Draft'}
            </Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  )
}

export default ClinicalNotes
