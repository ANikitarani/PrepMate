import { ArrowLeft, Compass } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return <div className="grid min-h-[65vh] place-items-center"><div className="max-w-md text-center"><span className="mx-auto grid size-14 place-items-center rounded-2xl bg-indigo-50 text-indigo-600"><Compass size={25} /></span><p className="mt-5 text-[10px] font-bold uppercase tracking-[.2em] text-indigo-600">404 · Not found</p><h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">This page wandered off</h1><p className="mt-2 text-sm leading-6 text-slate-500">The page you’re looking for doesn’t live here. Head back to your dashboard and keep your momentum.</p><Link to="/" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"><ArrowLeft size={14} /> Back to dashboard</Link></div></div>
}
