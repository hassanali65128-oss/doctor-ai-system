import axios from 'axios'

const TOKEN_STORAGE_KEY = 'mednote_access_token'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
})

export const getStoredToken = () => localStorage.getItem(TOKEN_STORAGE_KEY)
export const setStoredToken = (token) => localStorage.setItem(TOKEN_STORAGE_KEY, token)
export const clearStoredToken = () => localStorage.removeItem(TOKEN_STORAGE_KEY)

// Attach JWT access token to outgoing requests when present
api.interceptors.request.use(
  (config) => {
    const token = getStoredToken()
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error),
)

// Normalize API errors (401, 403, 404, 500, and network errors)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status
    const detail = error.response?.data?.detail

    let message = 'An unexpected error occurred. Please try again.'
    if (!error.response) {
      message = 'Cannot connect to the backend server. Ensure FastAPI is running on http://127.0.0.1:8000.'
    } else if (status === 401) {
      const requestUrl = error.config?.url || ''
      const isAuthEndpoint = requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register')
      if (!isAuthEndpoint) {
        clearStoredToken()
        window.dispatchEvent(new Event('mednote:unauthorized'))
      }
      message = typeof detail === 'string' ? detail : 'Your session has expired. Please log in again.'
    } else if (status === 403) {
      message = typeof detail === 'string' ? detail : 'You do not have permission to perform this action.'
    } else if (status === 404) {
      message = typeof detail === 'string' ? detail : 'The requested record was not found.'
    } else if (status === 503) {
      message = typeof detail === 'string'
        ? detail
        : 'The backend is running, but its database is unavailable. Check the backend database configuration.'
    } else if (status === 422 && Array.isArray(detail)) {
      message = detail.map((item) => item.msg).join(', ')
    } else if (status >= 500) {
      message = 'A server error occurred. Please try again later.'
    } else if (typeof detail === 'string') {
      message = detail
    }

    const normalizedError = new Error(message)
    normalizedError.status = status
    return Promise.reject(normalizedError)
  },
)

export const checkHealth = async () => {
  const response = await api.get('/health')
  return response.data
}

export const checkDatabaseHealth = async () => {
  const response = await api.get('/health/db')
  return response.data
}

export default api
