import api from './api'

const clinicalNoteService = {
  async list({ consultationId, status, skip = 0, limit = 20 } = {}) {
    const params = { skip, limit }
    if (consultationId) params.consultation_id = consultationId
    if (status) params.status = status
    const response = await api.get('/clinical-notes', { params })
    return response.data
  },

  async getById(id) {
    const response = await api.get(`/clinical-notes/${id}`)
    return response.data
  },

  async create(payload) {
    const response = await api.post('/clinical-notes', payload)
    return response.data
  },

  async update(id, payload) {
    const response = await api.put(`/clinical-notes/${id}`, payload)
    return response.data
  },

  async approve(id) {
    const response = await api.post(`/clinical-notes/${id}/approve`)
    return response.data
  },
  async regenerate(transcriptId) {
    const response = await api.post(`/transcripts/${transcriptId}/regenerate`)
    return response.data
  },
}

export default clinicalNoteService
