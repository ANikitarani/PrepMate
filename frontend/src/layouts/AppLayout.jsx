import { ArrowUpRight, Sparkles } from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'

const navClass = ({ isActive }) =>
  `rounded-full px-4 py-2 text-sm font-medium transition ${isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'}`

export default function AppLayout() {
  return (
    <div className="min-h-screen bg-[#f7f8fc]">
      <header className="sticky top-0 z-10 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <NavLink to="/" className="flex items-center gap-3" aria-label="PrepMate AI home">
            <span className="grid size-10 place-items-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-200"><Sparkles size={20} /></span>
            <span className="text-lg font-bold tracking-tight text-slate-900">PrepMate<span className="text-indigo-600"> AI</span></span>
          </NavLink>
          <nav className="flex items-center gap-1 sm:gap-2" aria-label="Main navigation">
            <NavLink to="/" end className={navClass}>Home</NavLink>
            <NavLink to="/dashboard" className={navClass}>Dashboard</NavLink>
          </nav>
          <a href="https://github.com/ANikitarani/PrepMate" target="_blank" rel="noreferrer" className="hidden items-center gap-1 text-sm font-semibold text-slate-600 hover:text-indigo-700 sm:flex">Project <ArrowUpRight size={15} /></a>
        </div>
      </header>
      <main><Outlet /></main>
      <footer className="mx-auto max-w-7xl px-5 py-8 text-center text-xs text-slate-400 sm:px-8">© {new Date().getFullYear()} PrepMate AI · Built for your next opportunity</footer>
    </div>
  )
}
