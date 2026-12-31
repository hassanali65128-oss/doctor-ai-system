import api from './api'

const consultationService = {
  async list({ patientId, doctorId, status, consultationDate, skip = 0, limit = 20 } = {}) {
    const params = { skip, limit }
    if (patientId) params.patient_id = patientId
    if (doctorId) params.doctor_id = doctorId
    if (status) params.status = status
    if (consultationDate) params.consultation_date = consultationDate
    const response = await api.get('/consultations', { params })
    return response.data
  },

  async getById(id) {
    const response = await api.get(`/consultations/${id}`)
    return response.data
  },

  async create(payload) {
    const response = await api.post('/consultations', payload)
    return response.data
  },

  async update(id, payload) {
    const response = await api.put(`/consultations/${id}`, payload)
    return response.data
  },

  async updateStatus(id, status) {
    const response = await api.patch(`/consultations/${id}/status`, { status })
    return response.data
  },
}

export default consultationService
