import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import Login from './pages/Login'
import Register from './pages/Register'
import AuthCallback from './pages/AuthCallback'
import Dashboard from './pages/Dashboard'
import StockDetail from './pages/StockDetail'
import Backtest from './pages/Backtest'
import Screener from './pages/Screener'
import Options from './pages/Options'
import Portfolio from './pages/Portfolio'
import Navbar from './components/Navbar'
import ProtectedRoute from './components/ProtectedRoute'

export default function App() {
  const { user, loading } = useAuth()
  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-gray-950">
      <div className="w-10 h-10 border-4 border-green-500 border-t-transparent rounded-full animate-spin" />
    </div>
  )
  return (
    <div className="min-h-screen bg-gray-950">
      {user && <Navbar />}
      <Routes>
        <Route path="/login"          element={!user ? <Login />    : <Navigate to="/dashboard" />} />
        <Route path="/register"       element={!user ? <Register /> : <Navigate to="/dashboard" />} />
        <Route path="/auth/callback"  element={<AuthCallback />} />
        <Route path="/dashboard"      element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/stock/:ticker"  element={<ProtectedRoute><StockDetail /></ProtectedRoute>} />
        <Route path="/backtest"       element={<ProtectedRoute><Backtest /></ProtectedRoute>} />
        <Route path="/screener"       element={<ProtectedRoute><Screener /></ProtectedRoute>} />
        <Route path="/options"        element={<ProtectedRoute><Options /></ProtectedRoute>} />
        <Route path="/portfolio"      element={<ProtectedRoute><Portfolio /></ProtectedRoute>} />
        <Route path="/"               element={<Navigate to={user ? "/dashboard" : "/login"} />} />
      </Routes>
    </div>
  )
}
