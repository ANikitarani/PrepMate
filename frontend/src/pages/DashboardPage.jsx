import { ArrowLeft, Bell, BookOpenCheck, CalendarDays, CircleUserRound, Target } from 'lucide-react'
import { Link } from 'react-router-dom'

const cards = [
  { icon: Target, title: 'Your goals', description: 'Your preparation goals will appear here.' },
  { icon: BookOpenCheck, title: 'Practice', description: 'Practice sessions are coming in a future module.' },
  { icon: CalendarDays, title: 'Your plan', description: 'A clear preparation plan is on its way.' },
]

export default function DashboardPage() {
  return (
    <div className="mx-auto min-h-[calc(100vh-140px)] max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
      <div className="flex items-center justify-between"><Link to="/" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-indigo-600"><ArrowLeft size={16} /> Back home</Link><button aria-label="Notifications" className="grid size-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500"><Bell size={18} /></button></div>
      <div className="mt-10 flex items-start gap-4"><span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-indigo-600 text-white"><CircleUserRound size={24} /></span><div><p className="text-sm font-medium text-indigo-600">Your workspace</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Welcome to your dashboard</h1><p className="mt-3 max-w-2xl leading-7 text-slate-500">This is your starting point for placement preparation. Your personalized tools and progress will take shape here.</p></div></div>
      <div className="mt-10 grid gap-4 md:grid-cols-3">{cards.map(({ icon: Icon, title, description }) => <article key={title} className="rounded-2xl border border-slate-200 bg-white p-6"><span className="grid size-10 place-items-center rounded-xl bg-indigo-50 text-indigo-600"><Icon size={20} /></span><h2 className="mt-4 font-semibold text-slate-900">{title}</h2><p className="mt-2 text-sm leading-6 text-slate-500">{description}</p></article>)}</div>
      <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white/60 p-8 text-center"><p className="text-sm font-semibold text-slate-700">Dashboard setup is ready</p><p className="mt-1 text-sm text-slate-500">More features will be added in the next development module.</p></div>
    </div>
  )
}
