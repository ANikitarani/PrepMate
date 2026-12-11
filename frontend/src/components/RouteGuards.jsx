import { Navigate, useLocation } from 'react-router-dom'
import { LoadingState } from './ui.jsx'
import { useAuth } from '../context/AuthContext.jsx'

export function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <main className="grid min-h-screen place-items-center bg-slate-50 px-5"><LoadingState label="Restoring your session..." /></main>
  return user ? children : <Navigate to="/login" replace state={{ from: location.pathname }} />
}

export function PublicOnly({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <main className="grid min-h-screen place-items-center bg-slate-50 px-5"><LoadingState label="Checking your session..." /></main>
  return user ? <Navigate to="/dashboard" replace /> : children
}
