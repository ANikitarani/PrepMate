import { useState } from 'react'
import { Bell, ChevronDown, LogOut, Menu, Search, Settings2, UserRound } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { navigation } from './Sidebar.jsx'
import { useBackendHealth } from '../hooks/useBackendHealth.js'
import { useWorkspace } from '../context/WorkspaceContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'

export default function Navbar({ onMenu }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const { user: authUser, logout } = useAuth()
  const current = navigation.find((item) => item.to === pathname)
  const backend = useBackendHealth()
  const { user } = useWorkspace()
  const profile = authUser || user
  const initials = (profile?.name || '').split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
  const handleLogout = async () => {
    await logout()
    navigate('/', { replace: true })
  }
  const backendColor = backend.state === 'online' ? 'bg-emerald-500' : backend.state === 'offline' ? 'bg-rose-500' : 'bg-amber-400 animate-pulse'
  return (
    <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-xl sm:px-7 lg:px-9">
      <div className="flex min-w-0 items-center gap-3"><button onClick={onMenu} className="grid size-9 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-600 lg:hidden" aria-label="Open navigation"><Menu size={18} /></button><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-800">{current?.label || 'Page not found'}</p><p className="mt-0.5 hidden text-[11px] text-slate-400 sm:block">Your Personal AI Placement Preparation Agent</p></div></div>
      <div className="flex items-center gap-2 sm:gap-3"><div className="hidden items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-2 lg:flex"><span className={`size-1.5 rounded-full ${backendColor}`} /><span className="text-[9px] text-slate-500">{backend.state === 'online' ? 'API connected' : backend.state === 'offline' ? 'API offline' : 'Connecting'}</span></div><div className="hidden h-9 w-44 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-slate-400 md:flex"><Search size={15} /><span className="text-xs">Search workspace</span><kbd className="ml-auto rounded border border-slate-200 bg-white px-1 py-0.5 text-[9px]">⌘ K</kbd></div><button className="relative grid size-9 place-items-center rounded-xl border border-slate-200 text-slate-500 transition hover:bg-slate-50 hover:text-indigo-600" aria-label="Notifications"><Bell size={17} /><span className="absolute right-[8px] top-[7px] size-1.5 rounded-full bg-rose-500 ring-2 ring-white" /></button><div className="hidden h-8 border-l border-slate-200 sm:block" /><div className="relative"><button onClick={() => setMenuOpen((value) => !value)} className="flex items-center gap-2 rounded-xl p-1 hover:bg-slate-50" aria-expanded={menuOpen}><div className="grid size-9 place-items-center rounded-full bg-gradient-to-br from-violet-200 to-indigo-300 text-[11px] font-bold text-indigo-900">{initials}</div><div className="hidden text-left sm:block"><p className="text-xs font-semibold text-slate-700">{profile?.name || 'Your profile'}</p><p className="max-w-36 truncate text-[10px] text-slate-400">{profile?.email || ''}</p></div><ChevronDown size={14} className="hidden text-slate-400 sm:block" /></button>{menuOpen && <div className="absolute right-0 top-12 w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-xl"><div className="border-b border-slate-100 px-3 py-2"><p className="truncate text-xs font-semibold text-slate-800">{profile?.name}</p><p className="mt-0.5 truncate text-[10px] text-slate-400">{profile?.email}</p></div><Link to="/settings" onClick={() => setMenuOpen(false)} className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-600 hover:bg-slate-50"><UserRound size={14} /> Profile</Link><Link to="/settings" onClick={() => setMenuOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-600 hover:bg-slate-50"><Settings2 size={14} /> Settings</Link><button onClick={handleLogout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-rose-600 hover:bg-rose-50"><LogOut size={14} /> Logout</button></div>}</div></div>
    </header>
  )
}
