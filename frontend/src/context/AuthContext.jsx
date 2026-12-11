import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { authApi, setCsrfToken } from '../services/api.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const restore = useCallback(async () => {
    setLoading(true)
    try {
      const result = await authApi.me()
      setCsrfToken(result.csrfToken)
      setUser(result.data)
    } catch {
      setCsrfToken()
      setUser(null)
    } finally { setLoading(false) }
  }, [])

  useEffect(() => { void restore() }, [restore])

  const login = useCallback(async (payload) => {
    const result = await authApi.login(payload)
    setCsrfToken(result.csrfToken)
    setUser(result.data)
    return result.data
  }, [])

  const register = useCallback(async (payload) => {
    const result = await authApi.register(payload)
    setCsrfToken(result.csrfToken)
    setUser(result.data)
    return result.data
  }, [])

  const logout = useCallback(async () => {
    try { await authApi.logout() }
    finally { setCsrfToken(); setUser(null) }
  }, [])

  const value = useMemo(() => ({ user, loading, login, register, logout, restore }), [user, loading, login, register, logout, restore])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used within AuthProvider.')
  return value
}
