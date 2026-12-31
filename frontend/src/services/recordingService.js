import api from './api'

const recordingService = {
  async upload(consultationId, file) {
    const body = new FormData()
    body.append('consultation_id', consultationId)
    body.append('file', file)
    const response = await api.post('/recordings/upload', body, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000,
    })
    return response.data
  },
  async transcribe(recordingId) {
    const response = await api.post(`/transcripts/from-recording/${recordingId}?force=true`, null, { timeout: 0 })
    return response.data
  },
  async extract(transcriptId) {
    const response = await api.post(`/transcripts/${transcriptId}/extract`, null)
    return response.data
  },
  async regenerate(transcriptId) {
    const response = await api.post(`/transcripts/${transcriptId}/regenerate`, null)
    return response.data
  },
}

export default recordingService
