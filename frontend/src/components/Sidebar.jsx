import { Activity, BookOpenCheck, BrainCircuit, ChartNoAxesCombined, ChevronLeft, Clock3, Command, GitCompareArrows, LayoutDashboard, Library, Settings2, Sparkles, X } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useWorkspace } from '../context/WorkspaceContext.jsx'

export const navigation = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { label: 'AI Study Assistant', to: '/assistant', icon: BrainCircuit },
  { label: 'My Learning Plan', to: '/learning-plan', icon: BookOpenCheck },
  { label: 'Progress Analytics', to: '/analytics', icon: ChartNoAxesCombined },
  { label: 'Memory Center', to: '/memory', icon: Library },
  { label: 'Session History', to: '/sessions', icon: Clock3 },
  { label: 'Session 1 vs 5', to: '/session-comparison', icon: GitCompareArrows },
  { label: 'Agent Activity Logs', to: '/activity', icon: Activity },
  { label: 'Settings', to: '/settings', icon: Settings2 },
]

export default function Sidebar({ collapsed, onToggle, mobileOpen, onClose }) {
  const { user } = useWorkspace()
  const initials = (user?.name || '').split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
  return (
    <>
      {mobileOpen && <button className="fixed inset-0 z-30 bg-slate-950/40 backdrop-blur-[2px] lg:hidden" aria-label="Close navigation" onClick={onClose} />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[270px] flex-col bg-[#111b36] text-white transition-all duration-300 lg:translate-x-0 ${collapsed ? 'lg:w-[84px]' : 'lg:w-[270px]'} ${mobileOpen ? 'translate-x-0' : '-translate-x-full'} lg:static lg:z-20`}>
        <div className="flex h-[76px] shrink-0 items-center gap-3 border-b border-white/[0.08] px-5">
          <span className="grid size-10 shrink-0 place-items-center rounded-[14px] bg-indigo-500 text-white shadow-lg shadow-indigo-950/40"><Sparkles size={20} /></span>
          <div className={`min-w-0 flex-1 leading-tight ${collapsed ? 'lg:hidden' : ''}`}><p className="font-bold tracking-tight">PrepMate <span className="text-indigo-300">AI</span></p><p className="mt-1 truncate text-[10px] text-slate-400">Your placement sidekick</p></div>
          <button onClick={onClose} className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-white/10 lg:hidden" aria-label="Close menu"><X size={18} /></button>
          <button onClick={onToggle} className="hidden size-8 place-items-center rounded-lg text-slate-400 hover:bg-white/10 lg:grid" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}><ChevronLeft className={collapsed ? 'rotate-180' : ''} size={17} /></button>
        </div>
        <div className={`px-5 pb-2 pt-7 text-[10px] font-semibold uppercase tracking-[.17em] text-slate-500 ${collapsed ? 'lg:hidden' : ''}`}>Workspace</div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4" aria-label="Main navigation">
          {navigation.map(({ label, to, icon: Icon }) => <NavLink key={to} to={to} onClick={onClose} title={collapsed ? label : undefined} className={({ isActive }) => `group relative flex items-center gap-3 rounded-xl px-3 py-[11px] text-[13px] font-medium transition-all ${isActive ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-950/20' : 'text-slate-400 hover:bg-white/[.06] hover:text-white'} ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}><Icon className="shrink-0" size={18} strokeWidth={1.8} /><span className={collapsed ? 'lg:hidden' : ''}>{label}</span>{collapsed && <span className="pointer-events-none absolute left-[72px] z-50 hidden whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs text-white shadow-xl group-hover:block">{label}</span>}</NavLink>)}
        </nav>
        <div className={`mx-3 mb-3 rounded-2xl border border-white/[.08] bg-white/[.04] p-3 ${collapsed ? 'lg:hidden' : ''}`}>
          <div className="flex items-center gap-2"><span className="grid size-8 place-items-center rounded-lg bg-indigo-400/15 text-indigo-200"><Command size={15} /></span><div><p className="text-xs font-semibold">Sidekick is ready</p><p className="mt-0.5 text-[10px] text-slate-400">Your workspace</p></div><span className="ml-auto size-1.5 rounded-full bg-emerald-400" /></div>
        </div>
        <div className="border-t border-white/[.08] p-4"><div className="flex items-center gap-3"><div className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-violet-300 to-indigo-400 text-xs font-bold text-indigo-950">{initials}</div><div className={`min-w-0 flex-1 ${collapsed ? 'lg:hidden' : ''}`}><p className="truncate text-xs font-semibold">{user?.name || 'Your profile'}</p><p className="mt-0.5 truncate text-[10px] text-slate-400">Candidate profile</p></div><span className={`text-slate-500 ${collapsed ? 'lg:hidden' : ''}`}><Command size={14} /></span></div></div>
      </aside>
    </>
  )
}
