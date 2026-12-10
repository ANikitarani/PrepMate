import { useEffect, useMemo, useState } from 'react'
import { BookOpen, Clock3, Focus, MessageSquareText, Pencil, Plus, Search, Sparkles, Target, Trash2 } from 'lucide-react'
import { ConfirmationDialog, EmptyState, PageHeader } from '../components/ui.jsx'
import { useWorkspace } from '../context/WorkspaceContext.jsx'
import { memoryApi } from '../services/api.js'

const icons = { target: Target, sparkles: Sparkles, focus: Focus, book: BookOpen, message: MessageSquareText, clock: Clock3 }

export default function MemoryPage() {
  const { user, memoryItems, memoryHistory, source, saveMemoryItem, addMemoryItem, removeMemoryItem, clearMemory } = useWorkspace()
  const [editing, setEditing] = useState(null)
  const [draft, setDraft] = useState('')
  const [removeId, setRemoveId] = useState(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const [search, setSearch] = useState('')
  const [searchMatches, setSearchMatches] = useState(null)
  const [searchError, setSearchError] = useState('')
  const [summary, setSummary] = useState(null)

  useEffect(() => {
    if (source !== 'backend' || !user?._id) { setSummary(null); return undefined }
    let cancelled = false
    memoryApi.summary(user._id).then((result) => { if (!cancelled) setSummary(result) }).catch(() => { if (!cancelled) setSummary(null) })
    return () => { cancelled = true }
  }, [source, user?._id, memoryHistory])

  useEffect(() => {
    if (source !== 'backend' || !user?._id || !search.trim()) { setSearchMatches(null); setSearchError(''); return undefined }
    let cancelled = false
    const timer = window.setTimeout(() => {
      memoryApi.search(user._id, search.trim()).then((matches) => {
        if (!cancelled) { setSearchMatches(matches); setSearchError('') }
      }).catch((error) => {
        if (!cancelled) setSearchError(error.response?.data?.message || 'Memory search is unavailable.')
      })
    }, 250)
    return () => { cancelled = true; window.clearTimeout(timer) }
  }, [search, source, user?._id])

  const visibleItems = useMemo(() => {
    if (!search.trim()) return memoryItems
    const query = search.trim().toLowerCase()
    return memoryItems.filter((item) => `${item.title} ${item.type} ${item.detail}`.toLowerCase().includes(query))
  }, [memoryItems, search])

  const save = async (item) => { await saveMemoryItem(item, draft); setEditing(null) }
  return <>
    <PageHeader eyebrow={source === 'backend' ? 'Saved to your demo workspace' : 'Local demo memory'} title="Memory center" description="Review the learning information PrepMate keeps, search it, correct editable details, and inspect memory changes." action={<div className="flex flex-wrap gap-2"><button onClick={() => void addMemoryItem()} className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"><Plus size={15} /> Add memory</button>{source === 'backend' && <button onClick={() => setConfirmClear(true)} className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"><Trash2 size={14} /> Clear memory</button>}</div>} />
    <div className="mb-5 flex gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white text-indigo-600"><Sparkles size={17} /></span><p className="text-xs leading-5 text-indigo-900"><strong>Memory, made visible.</strong> Profile memory is isolated to the active demo user. Feedback and completed topics are recorded as learning context. {source === 'backend' ? 'Edits and history are saved in MongoDB.' : 'Local demo edits remain in this browser session.'}</p></div>
    <label className="mb-5 flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5"><Search size={15} className="shrink-0 text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search learning memory" className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-slate-400" /><span className="text-[9px] text-slate-400">{searchMatches ? `${searchMatches.length} match${searchMatches.length === 1 ? '' : 'es'}` : ''}</span></label>
    {searchError && <p role="alert" className="mb-3 text-xs text-rose-600">{searchError}</p>}
    {summary && <section className="mb-5 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-3"><div><p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Learning history summary</p><p className="mt-1 text-xs font-semibold text-slate-800">{summary.learningGoal || 'No learning goal saved'}</p><p className="mt-1 text-[10px] text-slate-500">{summary.currentSkillLevel} · {summary.tasks.completed} of {summary.tasks.total} tasks completed · {summary.recentSessions.length} agent sessions</p></div><div><p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Focus topics</p><p className="mt-1 text-xs text-slate-600">{summary.weakTopics.length ? summary.weakTopics.join(', ') : 'No weak topics recorded'}</p></div><div><p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Latest feedback</p><p className="mt-1 text-xs text-slate-600">{summary.recentFeedback[0]?.suggestions || 'No feedback recorded yet'}</p></div></section>}
    {visibleItems.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{visibleItems.map((item) => { const Icon = icons[item.icon] || Sparkles; return <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_3px_16px_rgba(28,39,73,.035)] transition hover:-translate-y-0.5 hover:shadow-md"><div className="flex items-start justify-between"><span className="grid size-10 place-items-center rounded-xl bg-indigo-50 text-indigo-600"><Icon size={18} /></span>{item.editable !== false && <div className="flex gap-1">{item.memoryField && <button onClick={() => { setEditing(item.id); setDraft(item.detail) }} aria-label={`Edit ${item.title}`} className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-indigo-50 hover:text-indigo-600"><Pencil size={14} /></button>}{item.deletable !== false && <button onClick={() => setRemoveId(item.id)} aria-label={`Delete ${item.title}`} className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 size={14} /></button>}</div>}</div><p className="mt-4 text-[9px] font-bold uppercase tracking-[.16em] text-indigo-500">{item.type}</p><h2 className="mt-1.5 text-sm font-bold text-slate-800">{item.title}</h2>{editing === item.id ? <div className="mt-3">{item.memoryField === 'currentSkillLevel' ? <select value={draft} onChange={(event) => setDraft(event.target.value)} className="w-full rounded-xl border border-indigo-200 p-3 text-xs"><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select> : <textarea value={draft} onChange={(event) => setDraft(event.target.value)} rows={3} className="w-full rounded-xl border border-indigo-200 p-3 text-xs leading-5 outline-none focus:ring-2 focus:ring-indigo-100" />}<div className="mt-2 flex justify-end gap-2"><button onClick={() => setEditing(null)} className="rounded-lg px-3 py-1.5 text-[10px] font-semibold text-slate-500">Cancel</button><button onClick={() => void save(item)} className="rounded-lg bg-indigo-600 px-3 py-1.5 text-[10px] font-semibold text-white">Save memory</button></div></div> : <p className="mt-2 text-xs leading-5 text-slate-500">{item.detail}</p>}</article> })}</div> : <EmptyState title={search.trim() ? 'No matching memory' : 'No saved memory yet'} description={search.trim() ? 'Try a different topic or phrase.' : 'As you study and share feedback, relevant memory will appear here.'} />}

    <section className="mt-7 rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-center gap-2"><Clock3 size={15} className="text-indigo-500" /><div><h2 className="text-sm font-bold text-slate-800">Memory update history</h2><p className="mt-1 text-[10px] text-slate-400">Recent saved changes, without storing full chat transcripts as memory.</p></div></div>{memoryHistory?.length ? <ol className="mt-4 space-y-3">{memoryHistory.slice(0, 8).map((event) => <li key={event._id} className="flex flex-col gap-1 border-l-2 border-indigo-100 pl-3 sm:flex-row sm:items-start sm:justify-between"><div><p className="text-xs font-medium text-slate-700">{event.summary}</p><p className="text-[9px] text-slate-400">{event.operation} · {event.source}{event.changedFields?.length ? ` · ${event.changedFields.join(', ')}` : ''}</p></div><time className="text-[9px] text-slate-400">{new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(event.createdAt))}</time></li>)}</ol> : <p className="mt-4 text-xs text-slate-400">No memory changes have been recorded yet.</p>}</section>

    <ConfirmationDialog open={removeId !== null} title="Remove this memory?" description="This removes the selected item from this profile. Its change event stays in the memory history." confirmLabel="Remove memory" destructive onCancel={() => setRemoveId(null)} onConfirm={async () => { const item = memoryItems.find((entry) => entry.id === removeId); if (item) await removeMemoryItem(item); setRemoveId(null) }} />
    <ConfirmationDialog open={confirmClear} title="Clear all long-term memory?" description="This removes saved goals, topics, preferences, feedback summaries, recommendations, and observations. Session and feedback history records remain available in their history views. A deletion event stays in memory history." confirmLabel="Clear all memory" destructive onCancel={() => setConfirmClear(false)} onConfirm={async () => { await clearMemory(); setConfirmClear(false) }} />
    <p className="mt-5 text-center text-[10px] text-slate-400">{source === 'backend' ? 'Demo profile memory · scoped to the active profile' : 'Local demo memory · synthetic content'}</p>
  </>
}
