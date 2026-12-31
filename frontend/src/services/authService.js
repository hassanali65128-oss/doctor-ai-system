import api, { clearStoredToken, setStoredToken } from './api'

const authService = {
  async register({ fullName, email, password }) {
    const response = await api.post('/auth/register', {
      full_name: fullName,
      email,
      password,
    })
    return response.data
  },

  async login({ email, password }) {
    const response = await api.post('/auth/login', { email, password })
    if (response.data?.access_token) {
      setStoredToken(response.data.access_token)
    }
    return response.data
  },

  async getCurrentUser() {
    const response = await api.get('/auth/me')
    return response.data
  },

  async logout() {
    try {
      await api.post('/auth/logout')
    } finally {
      clearStoredToken()
    }
  },
}

export default authService
