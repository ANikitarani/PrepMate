import { useMemo, useState } from 'react'
import { ArrowLeftRight, ClipboardCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EmptyState, PageHeader } from '../components/ui.jsx'
import { useWorkspace } from '../context/WorkspaceContext.jsx'

const asList = (value) => Array.isArray(value) && value.length ? value.join(', ') : 'Not recorded'

export default function SessionComparisonPage() {
  const { user, sessions, feedback, source } = useWorkspace()
  const ordered = useMemo(() => [...sessions].sort((a, b) => a.sessionNumber - b.sessionNumber), [sessions])
  const [initialId, setInitialId] = useState('')
  const [updatedId, setUpdatedId] = useState('')
  const first = ordered.find((session) => String(session._id) === initialId) || ordered.find((session) => session.sessionNumber === 1)
  const fifth = ordered.find((session) => String(session._id) === updatedId) || ordered.find((session) => session.sessionNumber === 5)
  const feedbackFor = (session) => feedback.find((item) => String(item.sessionId) === String(session?._id))
  const snapshot = (session) => session?.learningSnapshot || {}
  const intervalFeedback = feedback.filter((item) => {
    const session = ordered.find((record) => String(record._id) === String(item.sessionId))
    return session && first && fifth && session.sessionNumber > first.sessionNumber && session.sessionNumber <= fifth.sessionNumber
  })
  const topicCounts = new Map()
  intervalFeedback.forEach((item) => (item.difficultTopics || []).forEach((topic) => topicCounts.set(topic, (topicCounts.get(topic) || 0) + 1)))
  const reasons = [...topicCounts.entries()].sort((a, b) => b[1] - a[1]).map(([topic, count]) => `${topic} was marked difficult ${count} time${count === 1 ? '' : 's'}.`)
  const initialFeedback = feedbackFor(first)
  const updatedFeedback = feedbackFor(fifth)
  const rows = first && fifth ? [
    ['Learning goal', snapshot(first).learningGoal || user?.learningGoal || 'Not recorded', snapshot(fifth).learningGoal || user?.learningGoal || 'Not recorded'],
    ['Current skill level', snapshot(first).currentSkillLevel || 'Not recorded', snapshot(fifth).currentSkillLevel || 'Not recorded'],
    ['Weak topics', asList(snapshot(first).weakTopics || first.topics), asList(snapshot(fifth).weakTopics || fifth.topics)],
    ['Recommendations', asList(snapshot(first).recommendations || [first.recommendation]), asList(snapshot(fifth).recommendations || [fifth.recommendation])],
    ['Learning plan', snapshot(first).planTitle || 'Not recorded', snapshot(fifth).planTitle || 'Not recorded'],
    ['Feedback difficulty', initialFeedback?.difficultyLevel?.replaceAll('_', ' ') || 'No feedback', updatedFeedback?.difficultyLevel?.replaceAll('_', ' ') || 'No feedback'],
    ['Feedback topics', asList(initialFeedback?.difficultTopics), asList(updatedFeedback?.difficultTopics)],
    ['Tasks completed by session', String(first.tasksCompleted ?? first.completed ?? 0), String(fifth.tasksCompleted ?? fifth.completed ?? 0)],
  ] : []
  return <>
    <PageHeader eyebrow="Saved session snapshots" title="Session 1 vs Session 5" description="Compare recorded profiles, recommendations, tasks, and feedback. This page does not infer or claim a skill-improvement score." action={<Link to="/sessions" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-[10px] font-semibold text-slate-600"><ArrowLeftRight size={14} /> Session history</Link>} />
    {source === 'local-demo' && <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">Local fallback contains synthetic fixture data and cannot be used as evidence of actual progress.</p>}
    {first && fifth ? <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div className="flex items-center gap-2"><span className="grid size-9 place-items-center rounded-xl bg-indigo-50 text-indigo-600"><ClipboardCheck size={17} /></span><div><h2 className="text-sm font-bold text-slate-800">Recorded changes and context</h2><p className="mt-1 text-[10px] text-slate-400">Every value comes from a session snapshot or feedback record.</p></div></div><div className="flex flex-wrap items-center gap-2"><label className="text-[10px] text-slate-500">Initial<select value={initialId || String(first._id)} onChange={(event) => setInitialId(event.target.value)} className="ml-2 rounded-lg border border-slate-200 px-2 py-2 text-xs">{ordered.map((item) => <option key={item._id} value={item._id}>Session {item.sessionNumber}</option>)}</select></label><span className="text-xs text-slate-300">vs</span><label className="text-[10px] text-slate-500">Updated<select value={updatedId || String(fifth._id)} onChange={(event) => setUpdatedId(event.target.value)} className="ml-2 rounded-lg border border-slate-200 px-2 py-2 text-xs">{ordered.map((item) => <option key={item._id} value={item._id}>Session {item.sessionNumber}</option>)}</select></label></div></div><div className="mt-5 overflow-x-auto"><table className="w-full min-w-[640px] text-left text-xs"><thead><tr className="border-b border-slate-100 text-[10px] uppercase tracking-wide text-slate-400"><th className="py-3 pr-3">Metric</th><th className="px-3 py-3">Session {first.sessionNumber} {first.dataOrigin === 'synthetic_demo' ? '(synthetic)' : ''}</th><th className="py-3 pl-3">Session {fifth.sessionNumber} {fifth.dataOrigin === 'synthetic_demo' ? '(synthetic)' : ''}</th></tr></thead><tbody>{rows.map(([label, before, after]) => <tr key={label} className="border-b border-slate-50 align-top"><th className="py-3 pr-3 font-semibold text-slate-600">{label}</th><td className="px-3 py-3 text-slate-500">{before}</td><td className="py-3 pl-3 text-slate-700">{after}</td></tr>)}</tbody></table></div><div className="mt-4 rounded-xl bg-indigo-50 p-4 text-xs leading-5 text-indigo-900"><strong>Feedback context:</strong> {reasons.length ? reasons.join(' ') : 'No difficult-topic feedback is saved between the selected sessions.'} {JSON.stringify(snapshot(first).recommendations || []) !== JSON.stringify(snapshot(fifth).recommendations || []) ? 'The stored recommendation snapshots differ.' : 'The saved recommendation snapshots match or are unavailable.'}<p className="mt-1 text-[10px] text-indigo-700">{first.dataOrigin === 'synthetic_demo' || fifth.dataOrigin === 'synthetic_demo' ? 'Synthetic demonstration records are included; this is not a real user outcome.' : 'This comparison describes recorded data only and does not estimate improvement.'}</p></div></section> : <div><EmptyState title="Session 1 and Session 5 are not both available" description="Open Session History and load the clearly labelled synthetic five-session demo, or create enough saved sessions for a comparison." /><div className="mt-3 text-center"><Link to="/sessions" className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white">Open session history</Link></div></div>}
  </>
}
