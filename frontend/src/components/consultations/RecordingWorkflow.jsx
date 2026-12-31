import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { CircleAlert, Mic, Pause, Play, Square, Upload, WandSparkles } from 'lucide-react'
import Button from '../common/Button'
import recordingService from '../../services/recordingService'

function formatDuration(seconds) {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

export default function RecordingWorkflow({ consultationId, doctorId }) {
  const recorderRef = useRef(null)
  const streamRef = useRef(null)
  const chunksRef = useRef([])
  const [recorderState, setRecorderState] = useState('idle')
  const [seconds, setSeconds] = useState(0)
  const [audioBlob, setAudioBlob] = useState(null)
  const [recording, setRecording] = useState(null)
  const [transcript, setTranscript] = useState(null)
  const [draft, setDraft] = useState(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (recorderState !== 'recording') return undefined
    const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000)
    return () => window.clearInterval(timer)
  }, [recorderState])

  useEffect(() => () => streamRef.current?.getTracks().forEach((track) => track.stop()), [])

  const start = async () => {
    setError('')
    setNotice('')
    setAudioBlob(null)
    setRecording(null)
    setTranscript(null)
    setDraft(null)
    setSeconds(0)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((type) => MediaRecorder.isTypeSupported(type))
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      chunksRef.current = []
      recorder.ondataavailable = (event) => { if (event.data.size) chunksRef.current.push(event.data) }
      recorder.onstop = () => {
        setAudioBlob(new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' }))
        stream.getTracks().forEach((track) => track.stop())
      }
      recorderRef.current = recorder
      recorder.start(1000)
      setRecorderState('recording')
    } catch {
      setError('Microphone access failed. Allow microphone access in your browser and try again.')
    }
  }

  const stop = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop()
    setRecorderState('idle')
  }

  const upload = async () => {
    if (!audioBlob) return
    setBusy('upload')
    setError('')
    setNotice('')
    try {
      const extension = audioBlob.type.includes('mp4') ? 'mp4' : 'webm'
      const file = new File([audioBlob], `consultation-${consultationId}.${extension}`, { type: audioBlob.type })
      setRecording(await recordingService.upload(consultationId, file))
      setAudioBlob(null)
    } catch (err) {
      setError(err.message || 'Audio upload failed. Try recording again.')
    } finally {
      setBusy('')
    }
  }

  const transcribe = async () => {
    setBusy('transcribe')
    setError('')
    setNotice('Transcribing with Gemini. This can take a little while; keep this page open.')
    try {
      const completedTranscript = await recordingService.transcribe(recording.id)
      setTranscript(completedTranscript)
      setDraft(await recordingService.extract(completedTranscript.id))
      setNotice('Transcript and review drafts were saved automatically.')
    } catch (err) {
      setNotice('')
      setError(err.message || 'Gemini transcription failed.')
    } finally {
      setBusy('')
    }
  }

  const extract = async () => {
    setBusy('extract')
    setError('')
    try {
      setDraft(await recordingService.extract(transcript.id))
    } catch (err) {
      setError(err.message || 'Could not prepare the review draft.')
    } finally {
      setBusy('')
    }
  }

  const regenerate = async () => {
    setBusy('regenerate')
    setError('')
    try {
      setDraft(await recordingService.regenerate(transcript.id))
    } catch (err) {
      setError(err.message || 'Could not regenerate the review drafts.')
    } finally {
      setBusy('')
    }
  }

  return (
    <section className="space-y-3 border-t border-slate-200 pt-4" aria-label="Recording and transcription">
      <h3 className="font-semibold text-slate-900">Recording and note draft</h3>
      <p className="text-xs text-slate-600">Audio is sent from the backend to Gemini for transcription. The transcript is kept in the consultation record.</p>
      <div className="flex flex-wrap items-center gap-2">
        {recorderState === 'idle' ? (
          <Button size="sm" variant="secondary" onClick={start}><Mic className="h-4 w-4" /> Record</Button>
        ) : (
          <>
            <span className="font-mono text-sm text-slate-700">{formatDuration(seconds)}</span>
            {recorderState === 'recording' ? (
              <Button size="sm" variant="outline" onClick={() => { recorderRef.current?.pause(); setRecorderState('paused') }}><Pause className="h-4 w-4" /> Pause</Button>
            ) : (
              <Button size="sm" variant="outline" onClick={() => { recorderRef.current?.resume(); setRecorderState('recording') }}><Play className="h-4 w-4" /> Resume</Button>
            )}
            <Button size="sm" variant="primary" onClick={stop}><Square className="h-3.5 w-3.5" /> Stop</Button>
          </>
        )}
        {audioBlob && <Button size="sm" variant="primary" disabled={Boolean(busy)} onClick={upload}><Upload className="h-4 w-4" /> {busy === 'upload' ? 'Uploading…' : 'Upload audio'}</Button>}
        {recording && <Button size="sm" variant="outline" disabled={Boolean(busy)} onClick={transcribe}>{busy === 'transcribe' ? 'Transcribing with Gemini…' : 'Transcribe with Gemini'}</Button>}
        {transcript && <Button size="sm" variant="outline" disabled={Boolean(busy)} onClick={extract}><WandSparkles className="h-4 w-4" /> Prepare SOAP draft</Button>}
      </div>
      {recording && <p className="text-xs text-slate-500">Uploaded: {recording.file_name} ({Math.ceil(recording.file_size / 1024)} KB)</p>}
      {transcript && <div className="rounded-lg bg-slate-50 p-3 text-sm"><p className="mb-1 font-medium">Transcript ({transcript.language || 'language unknown'})</p><p className="whitespace-pre-wrap">{transcript.transcript_text}</p></div>}
      {draft && <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm"><p className="font-semibold text-amber-900">{draft.message} Review all fields before approval.</p>{['subjective', 'objective', 'assessment', 'plan'].map((key) => <div key={key}><span className="font-medium capitalize">{key}: </span>{draft.clinical_note?.[key] || 'Not documented'}</div>)}<p className="text-xs text-amber-900">Prescription draft #{draft.prescription?.id}: {draft.prescription?.items?.length ? `${draft.prescription.items.length} explicit medication order(s) found.` : 'No explicit medication order found. Please enter or verify medication details.'}</p><div className="flex gap-3"><Link className="font-medium text-teal-700 underline" to="/clinical-notes">Review SOAP note #{draft.clinical_note?.id}</Link><Link className="font-medium text-teal-700 underline" to="/prescriptions">Review prescription drafts</Link><Button size="sm" variant="outline" disabled={Boolean(busy)} onClick={regenerate}>{busy === 'regenerate' ? 'Regenerating...' : 'Regenerate drafts'}</Button></div></div>}
      {notice && <p className="text-xs text-slate-600" role="status">{notice}</p>}
      {error && <p className="flex items-start gap-2 text-xs text-rose-700" role="alert"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />{error}</p>}
    </section>
  )
}
