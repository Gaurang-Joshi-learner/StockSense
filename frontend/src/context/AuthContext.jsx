import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import api from '../lib/api'
const AuthContext = createContext(null)
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const fetchMe = useCallback(async () => {
    try { const { data } = await api.get('/auth/me'); setUser(data) }
    catch { localStorage.removeItem('access_token'); localStorage.removeItem('refresh_token'); setUser(null) }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { if (localStorage.getItem('access_token')) fetchMe(); else setLoading(false) }, [fetchMe])
  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password })
    localStorage.setItem('access_token', data.access_token)
    localStorage.setItem('refresh_token', data.refresh_token)
    setUser(data.user)
  }
  const register = async (email, password, full_name) => {
    const { data } = await api.post('/auth/register', { email, password, full_name })
    localStorage.setItem('access_token', data.access_token)
    localStorage.setItem('refresh_token', data.refresh_token)
    setUser(data.user)
  }
  const loginWithTokens = (a, r) => {
    localStorage.setItem('access_token', a); localStorage.setItem('refresh_token', r); fetchMe()
  }
  const logout = () => {
    localStorage.removeItem('access_token'); localStorage.removeItem('refresh_token'); setUser(null)
  }
  return <AuthContext.Provider value={{ user, loading, login, register, logout, loginWithTokens }}>{children}</AuthContext.Provider>
}
export const useAuth = () => useContext(AuthContext)
