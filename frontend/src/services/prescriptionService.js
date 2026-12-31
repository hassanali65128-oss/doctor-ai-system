import api from './api'

const prescriptionService = {
  async list({ consultationId, patientId, status, skip = 0, limit = 20 } = {}) {
    const params = { skip, limit }
    if (consultationId) params.consultation_id = consultationId
    if (patientId) params.patient_id = patientId
    if (status) params.status = status
    const response = await api.get('/prescriptions', { params })
    return response.data
  },

  async getById(id) {
    const response = await api.get(`/prescriptions/${id}`)
    return response.data
  },

  async create(payload) {
    const response = await api.post('/prescriptions', payload)
    return response.data
  },

  async update(id, payload) {
    const response = await api.put(`/prescriptions/${id}`, payload)
    return response.data
  },

  async approve(id) {
    const response = await api.post(`/prescriptions/${id}/approve`)
    return response.data
  },

  async cancel(id) {
    const response = await api.post(`/prescriptions/${id}/cancel`)
    return response.data
  },

  async downloadPdf(id) {
    const response = await api.get(`/prescriptions/${id}/pdf`, { responseType: 'blob' })
    return response.data
  },

  async addItem(prescriptionId, itemPayload) {
    const response = await api.post(`/prescriptions/${prescriptionId}/items`, itemPayload)
    return response.data
  },

  async updateItem(prescriptionId, itemId, itemPayload) {
    const response = await api.put(
      `/prescriptions/${prescriptionId}/items/${itemId}`,
      itemPayload,
    )
    return response.data
  },

  async deleteItem(prescriptionId, itemId) {
    await api.delete(`/prescriptions/${prescriptionId}/items/${itemId}`)
  },
}

export default prescriptionService
