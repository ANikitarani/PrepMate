import { ArrowRight, BrainCircuit, BriefcaseBusiness, CheckCircle2, CircleHelp, Code2, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useBackendHealth } from '../hooks/useBackendHealth.js'

const features = [
  { icon: BrainCircuit, title: 'Practice with purpose', text: 'Build confidence through focused preparation for the roles you want.' },
  { icon: BriefcaseBusiness, title: 'Get placement ready', text: 'Bring your interview, aptitude, and career prep into one place.' },
  { icon: Code2, title: 'Grow at your pace', text: 'A personal workspace designed to help you make steady progress.' },
]

export default function WelcomePage() {
  const backend = useBackendHealth()
  const dot = backend.state === 'online' ? 'bg-emerald-500' : backend.state === 'offline' ? 'bg-rose-500' : 'bg-amber-400 animate-pulse'

  return (
    <div className="mx-auto max-w-7xl px-5 pb-16 pt-12 sm:px-8 sm:pt-20">
      <section className="relative overflow-hidden rounded-[2rem] bg-[#111b3b] px-7 py-12 text-white shadow-2xl shadow-indigo-950/10 sm:px-14 sm:py-16 lg:px-20">
        <div className="absolute -right-24 -top-36 size-96 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="absolute -bottom-44 right-1/3 size-80 rounded-full bg-blue-400/10 blur-3xl" />
        <div className="relative max-w-3xl">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-indigo-100"><Sparkles size={14} /> Your personal placement preparation agent</div>
          <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-6xl">Your next opportunity<br className="hidden sm:block" /> starts with <span className="text-indigo-300">PrepMate.</span></h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-slate-300 sm:text-lg">Prepare with more clarity and confidence. PrepMate AI brings your placement journey into a focused space built around you.</p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link to="/dashboard" className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 font-semibold text-[#17213b] transition hover:bg-indigo-50">Explore your workspace <ArrowRight size={17} /></Link>
            <a href="#how-it-helps" className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 px-5 py-3 font-semibold text-white transition hover:bg-white/10"><CircleHelp size={17} /> Learn more</a>
          </div>
        </div>
        <div className="relative mt-12 flex items-center gap-2 text-sm text-slate-300">
          <span className={`size-2 rounded-full ${dot}`} />
          <span>{backend.message}</span>
        </div>
      </section>

      <section id="how-it-helps" className="py-16 sm:py-20">
        <div className="mb-9 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div><p className="text-sm font-semibold uppercase tracking-[0.16em] text-indigo-600">A better way to get ready</p><h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">Make every preparation count.</h2></div>
          <p className="max-w-md text-sm leading-6 text-slate-500">A thoughtful starting point for the tools and guidance that will support your placement journey.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {features.map(({ icon: Icon, title, text }) => <article key={title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm shadow-slate-200/40"><span className="grid size-11 place-items-center rounded-xl bg-indigo-50 text-indigo-600"><Icon size={21} /></span><h3 className="mt-5 font-semibold text-slate-900">{title}</h3><p className="mt-2 text-sm leading-6 text-slate-500">{text}</p></article>)}
        </div>
      </section>
      <section className="flex flex-col items-start justify-between gap-5 rounded-2xl border border-indigo-100 bg-indigo-50/70 p-6 sm:flex-row sm:items-center sm:p-8">
        <div className="flex gap-4"><span className="mt-0.5 text-indigo-600"><CheckCircle2 size={22} /></span><div><h2 className="font-semibold text-slate-900">Your preparation, all in one place</h2><p className="mt-1 text-sm text-slate-600">Take a first look at the PrepMate workspace.</p></div></div>
        <Link to="/dashboard" className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700">Open dashboard <ArrowRight size={16} /></Link>
      </section>
    </div>
  )
}
