import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import Navbar from '../components/Navbar.jsx'
import Sidebar from '../components/Sidebar.jsx'
import { LoadingState } from '../components/ui.jsx'
import { useWorkspace } from '../context/WorkspaceContext.jsx'

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const { loading, error, toast, dismissToast } = useWorkspace()
  return <div className="min-h-screen bg-[#f5f6fa] text-slate-800"><div className="flex min-h-screen"><Sidebar collapsed={collapsed} onToggle={() => setCollapsed((value) => !value)} mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} /><div className="min-w-0 flex-1"><Navbar onMenu={() => setMobileOpen(true)} /><main className="mx-auto max-w-[1500px] px-4 py-6 sm:px-7 sm:py-8 lg:px-9">{error && !loading && <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs leading-5 text-rose-800">{error}</div>}{loading ? <LoadingState label="Loading your workspace…" /> : <Outlet />}</main></div></div>{toast && <div role="status" aria-live="polite" className={`fixed bottom-5 right-5 z-[80] flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-xl px-4 py-3 text-xs font-semibold text-white shadow-xl ${toast.kind === 'error' ? 'bg-rose-600' : 'bg-slate-900'}`}>{toast.message}<button onClick={dismissToast} className="ml-2 text-white/70 hover:text-white" aria-label="Dismiss notification">×</button></div>}</div>
}
