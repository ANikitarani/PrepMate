import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import Navbar from '../components/Navbar.jsx'
import Sidebar from '../components/Sidebar.jsx'
import { LoadingState } from '../components/ui.jsx'
import { useWorkspace } from '../context/WorkspaceContext.jsx'

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const { loading, source, error, toast, dismissToast } = useWorkspace()
  return <div className="min-h-screen bg-[#f5f6fa] text-slate-800"><div className="flex min-h-screen"><Sidebar collapsed={collapsed} onToggle={() => setCollapsed((value) => !value)} mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} /><div className="min-w-0 flex-1"><Navbar onMenu={() => setMobileOpen(true)} /><main className="mx-auto max-w-[1500px] px-4 py-6 sm:px-7 sm:py-8 lg:px-9">{source === 'local-demo' && !loading && <div className="mb-5 flex flex-col justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 sm:flex-row sm:items-center"><p className="text-xs leading-5 text-amber-900"><strong>Local demo mode.</strong> {error || 'Showing synthetic sample data because the backend is unavailable.'}</p><button onClick={() => window.location.reload()} className="self-start text-[10px] font-bold text-amber-800 underline sm:self-auto">Retry connection</button></div>}{loading ? <LoadingState label="Loading your demo workspace…" /> : <Outlet />}</main></div></div>{toast && <div role="status" aria-live="polite" className={`fixed bottom-5 right-5 z-[80] flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-xl px-4 py-3 text-xs font-semibold text-white shadow-xl ${toast.kind === 'error' ? 'bg-rose-600' : 'bg-slate-900'}`}>{toast.message}<button onClick={dismissToast} className="ml-2 text-white/70 hover:text-white" aria-label="Dismiss notification">×</button></div>}</div>
}
