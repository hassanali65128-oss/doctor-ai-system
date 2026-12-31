import api from './api'

const patientService = {
  async list({ search = '', skip = 0, limit = 20 } = {}) {
    const params = { skip, limit }
    if (search) params.search = search
    const response = await api.get('/patients', { params })
    return response.data
  },

  async getById(id) {
    const response = await api.get(`/patients/${id}`)
    return response.data
  },

  async create(payload) {
    const response = await api.post('/patients', payload)
    return response.data
  },

  async update(id, payload) {
    const response = await api.put(`/patients/${id}`, payload)
    return response.data
  },

  async remove(id) {
    const response = await api.delete(`/patients/${id}`)
    return response.data
  },
}

export default patientService
