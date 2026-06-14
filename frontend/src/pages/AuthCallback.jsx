import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
export default function AuthCallback() {
  const { loginWithTokens } = useAuth()
  const navigate = useNavigate()
  useEffect(() => {
    const p = new URLSearchParams(window.location.hash.substring(1))
    const a = p.get('access_token'), r = p.get('refresh_token')
    if (a && r) { loginWithTokens(a, r); navigate('/dashboard', { replace: true }) }
    else navigate('/login', { replace: true })
  }, [])
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full animate-spin" />
    </div>
  )
}
