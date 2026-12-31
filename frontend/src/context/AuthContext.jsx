import { createContext, useCallback, useEffect, useState } from 'react'
import authService from '../services/authService'
import { clearStoredToken, getStoredToken } from '../services/api'

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext(null)

/**
 * Manages live JWT authentication state with the FastAPI backend.
 * Note: Bearer tokens are stored in localStorage because the backend uses
 * stateless JWT auth rather than HttpOnly cookies. Avoid storing sensitive
 * medical data in browser storage.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(() => Boolean(getStoredToken()))

  const loadCurrentUser = useCallback(async () => {
    const token = getStoredToken()
    if (!token) {
      setUser(null)
      setIsLoading(false)
      return
    }
    try {
      const profile = await authService.getCurrentUser()
      setUser(profile)
    } catch {
      clearStoredToken()
      setUser(null)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (getStoredToken()) {
      loadCurrentUser()
    }
  }, [loadCurrentUser])

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null)
    }
    window.addEventListener('mednote:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('mednote:unauthorized', handleUnauthorized)
  }, [])

  const login = async ({ email, password }) => {
    const data = await authService.login({ email, password })
    setUser(data.user)
    return data
  }

  const register = async ({ fullName, email, password }) => {
    const createdUser = await authService.register({ fullName, email, password })
    return createdUser
  }

  const logout = async () => {
    try {
      await authService.logout()
    } catch {
      clearStoredToken()
    } finally {
      setUser(null)
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
