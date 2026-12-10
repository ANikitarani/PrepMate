import { useMemo, useState } from 'react'
import { ArrowDownRight, CalendarDays, Check, FlaskConical, MessageCircle, Send, Sparkles } from 'lucide-react'
import { PageHeader } from '../components/ui.jsx'
import { useWorkspace } from '../context/WorkspaceContext.jsx'

const list = (value) => Array.isArray(value) && value.length ? value.join(', ') : 'No saved data'

export default function SessionsPage() {
  const { user, sessions, feedback, feedbackAnalysis, source, recordFeedback, loadAdaptiveScenario } = useWorkspace()
  const [first, setFirst] = useState('1')
  const [second, setSecond] = useState('5')
  const [rating, setRating] = useState(4)
  const [usefulness, setUsefulness] = useState(4)
  const [difficultyLevel, setDifficultyLevel] = useState('about_right')
  const [difficultTopics, setDifficultTopics] = useState('')
  const [suggestions, setSuggestions] = useState('')
  const [feedbackSessionId, setFeedbackSessionId] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [loadingScenario, setLoadingScenario] = useState(false)
  const ordered = useMemo(() => [...sessions].sort((a, b) => a.sessionNumber - b.sessionNumber), [sessions])
  const left = ordered.find((session) => session.sessionNumber === Number(first)) || ordered[0]
  const right = ordered.find((session) => session.sessionNumber === Number(second)) || ordered.at(-1)
  const selectedSessionId = feedbackSessionId || String(ordered.find((item) => item.dataOrigin !== 'synthetic_demo')?._id || ordered[0]?._id || '')
  const hasFeedback = feedback.some((item) => String(item.sessionId) === selectedSessionId)
  const feedbackFor = (session) => feedback.find((item) => String(item.sessionId) === String(session?._id))
  const submitFeedback = async (event) => {
    event.preventDefault()
    if (!selectedSessionId || !user?._id || hasFeedback) return
    setSubmitting(true)
    const ok = await recordFeedback({
      userId: user._id, sessionId: selectedSessionId, rating, usefulness,
      difficultTopics: [...new Set(difficultTopics.split(',').map((item) => item.trim()).filter(Boolean))].slice(0, 20),
      difficultyLevel, suggestions,
    })
    setSubmitting(false)
    if (ok) { setSuggestions(''); setDifficultTopics('') }
  }
  const loadScenario = async () => {
    setLoadingScenario(true)
    await loadAdaptiveScenario()
    setLoadingScenario(false)
  }
  const snapshot = (session) => session?.learningSnapshot || {}
  const comparisonReasons = (() => {
    if (!left || !right) return []
    const records = feedback.filter((item) => {
      const session = ordered.find((candidate) => String(candidate._id) === String(item.sessionId))
      return session && session.sessionNumber > left.sessionNumber && session.sessionNumber <= right.sessionNumber
    })
    const counts = new Map()
    records.forEach((item) => (item.difficultTopics || []).forEach((topic) => counts.set(topic, (counts.get(topic) || 0) + 1)))
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([topic, count]) => `${topic} was marked difficult ${count} time${count === 1 ? '' : 's'} in the selected interval.`)
  })()
  const comparisonRows = left && right ? [
    ['Learning goal', snapshot(left).learningGoal || user?.learningGoal || 'Not recorded', snapshot(right).learningGoal || user?.learningGoal || 'Not recorded'],
    ['Weak topics', list(snapshot(left).weakTopics || left.topics), list(snapshot(right).weakTopics || right.topics)],
    ['Recommendations', list(snapshot(left).recommendations || [left.recommendation]), list(snapshot(right).recommendations || [right.recommendation])],
    ['Learning plan', snapshot(left).planTitle || 'Not recorded', snapshot(right).planTitle || 'Not recorded'],
    ['Explanation difficulty', feedbackFor(left)?.difficultyLevel?.replaceAll('_', ' ') || 'No feedback', feedbackFor(right)?.difficultyLevel?.replaceAll('_', ' ') || 'No feedback'],
    ['Completed / pending tasks at session start', `${snapshot(left).completedTaskCount ?? '—'} / ${snapshot(left).pendingTaskCount ?? '—'}`, `${snapshot(right).completedTaskCount ?? '—'} / ${snapshot(right).pendingTaskCount ?? '—'}`],
  ] : []

  return <>
    <PageHeader eyebrow={source === 'backend' ? 'Saved learning sessions' : 'Local synthetic history'} title="Session history" description="Review session records and feedback. Comparisons use saved snapshots and feedback; they do not estimate improvement." action={source === 'backend' ? <button onClick={loadScenario} disabled={loadingScenario} className="inline-flex items-center gap-2 rounded-xl border border-violet-200 bg-violet-50 px-3.5 py-2.5 text-[10px] font-semibold text-violet-700 disabled:opacity-60"><FlaskConical size={14} />{loadingScenario ? 'Loading scenario…' : 'Load synthetic 5-session demo'}</button> : <span className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-[10px] text-slate-500">Synthetic local fallback</span>} />

    <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"><div><div className="flex items-center gap-2"><span className="grid size-8 place-items-center rounded-lg bg-violet-50 text-violet-600"><Sparkles size={15} /></span><h2 className="text-sm font-bold text-slate-800">Compare saved sessions</h2></div><p className="mt-1.5 text-[10px] text-slate-400">Session snapshots and feedback only; synthetic records stay labelled.</p></div><div className="flex items-center gap-2"><label className="text-[10px] text-slate-400">Session</label><select value={left?.sessionNumber || first} onChange={(event) => setFirst(event.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs">{ordered.map((item) => <option key={item._id} value={item.sessionNumber}>{item.sessionNumber}{item.dataOrigin === 'synthetic_demo' ? ' · demo' : ''}</option>)}</select><span className="text-xs text-slate-300">vs</span><select value={right?.sessionNumber || second} onChange={(event) => setSecond(event.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs">{ordered.map((item) => <option key={item._id} value={item.sessionNumber}>{item.sessionNumber}{item.dataOrigin === 'synthetic_demo' ? ' · demo' : ''}</option>)}</select></div></div>
      {left && right ? <><div className="mt-5 overflow-x-auto"><table className="w-full min-w-[580px] text-left text-xs"><thead><tr className="border-b border-slate-100 text-[10px] uppercase tracking-wide text-slate-400"><th className="py-2 pr-3">Metric</th><th className="py-2 px-3">Session {left.sessionNumber}</th><th className="py-2 pl-3">Session {right.sessionNumber}</th></tr></thead><tbody>{comparisonRows.map(([label, before, after]) => <tr key={label} className="border-b border-slate-50 align-top"><th className="py-3 pr-3 font-semibold text-slate-600">{label}</th><td className="py-3 px-3 text-slate-500">{before}</td><td className="py-3 pl-3 text-slate-700">{after}</td></tr>)}</tbody></table></div><div className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3 text-[11px] leading-5 text-indigo-800"><strong>Recorded adaptation evidence:</strong> {comparisonReasons.length ? comparisonReasons.join(' ') : 'No difficult-topic feedback is recorded between these sessions.'} {snapshot(left).recommendations && snapshot(right).recommendations && JSON.stringify(snapshot(left).recommendations) !== JSON.stringify(snapshot(right).recommendations) ? 'The saved recommendation snapshots differ between the selected sessions.' : ''}<p className="mt-1 text-[10px] text-indigo-600">{left.dataOrigin === 'synthetic_demo' || right.dataOrigin === 'synthetic_demo' ? 'This comparison contains synthetic demonstration records and is not evidence of actual user progress.' : 'The comparison reflects stored user records; it does not calculate an improvement score.'}</p></div></> : <p className="mt-5 rounded-xl bg-slate-50 p-4 text-xs text-slate-500">Add or load sessions to compare recorded learning snapshots.</p>}
    </section>

    <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><div className="flex items-center gap-2"><span className="grid size-8 place-items-center rounded-lg bg-indigo-50 text-indigo-600"><MessageCircle size={15} /></span><div><h2 className="text-sm font-bold text-slate-800">Leave session feedback</h2><p className="text-[10px] text-slate-400">Feedback changes weak-topic and difficulty-aware recommendations.</p></div></div>{ordered.length ? <form onSubmit={submitFeedback} className="mt-4 grid gap-3 sm:grid-cols-2">
      <label className="text-[10px] font-semibold text-slate-500">Session<select value={selectedSessionId} onChange={(event) => setFeedbackSessionId(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">{ordered.map((session) => <option key={session._id} value={session._id}>Session {session.sessionNumber} · {session.date}{session.dataOrigin === 'synthetic_demo' ? ' · synthetic' : ''}</option>)}</select></label>
      <div className="grid grid-cols-2 gap-3"><label className="text-[10px] font-semibold text-slate-500">Rating<select value={rating} onChange={(event) => setRating(Number(event.target.value))} className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">{[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>{value} / 5</option>)}</select></label><label className="text-[10px] font-semibold text-slate-500">Usefulness<select value={usefulness} onChange={(event) => setUsefulness(Number(event.target.value))} className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">{[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>{value} / 5</option>)}</select></label></div>
      <label className="text-[10px] font-semibold text-slate-500">Explanation difficulty<select value={difficultyLevel} onChange={(event) => setDifficultyLevel(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"><option value="too_easy">Too easy</option><option value="about_right">Appropriate</option><option value="too_hard">Too difficult</option></select></label>
      <label className="text-[10px] font-semibold text-slate-500">Difficult topics<input value={difficultTopics} onChange={(event) => setDifficultTopics(event.target.value)} maxLength={1000} placeholder="For example: OOP, SQL" className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-normal" /></label>
      <label className="text-[10px] font-semibold text-slate-500 sm:col-span-2">What should PrepMate improve?<textarea value={suggestions} onChange={(event) => setSuggestions(event.target.value)} maxLength={1200} rows={2} placeholder="Share a short note about this session…" className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-normal outline-none focus:border-indigo-300" /></label>
      <div className="flex items-center justify-between sm:col-span-2"><p className="text-[10px] text-slate-400">{hasFeedback ? 'Feedback has already been submitted for this session.' : source === 'backend' ? 'Stored in this profile and used to adapt task recommendations.' : 'Local fallback feedback is not sent to the backend.'}</p><button disabled={submitting || hasFeedback || source !== 'backend'} className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-2 text-[10px] font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"><Send size={13} />{submitting ? 'Saving…' : hasFeedback ? 'Already submitted' : 'Submit feedback'}</button></div></form> : <p className="mt-4 text-xs text-slate-400">No sessions available to review yet.</p>}</section>

    {feedbackAnalysis && <section className="mb-6 rounded-2xl border border-violet-100 bg-violet-50/50 p-5"><h2 className="text-sm font-bold text-slate-800">Feedback-informed adjustments</h2><p className="mt-1 text-[10px] text-slate-500">Based on {feedbackAnalysis.feedbackCount} saved feedback record(s); synthetic entries are counted in the demo.</p><div className="mt-3 flex flex-wrap gap-2">{feedbackAnalysis.recommendations?.length ? feedbackAnalysis.recommendations.map((item) => <span key={item} className="rounded-lg bg-white px-3 py-2 text-[10px] text-violet-800">{item}</span>) : <span className="text-xs text-slate-500">Feedback will appear here after a session is rated.</span>}</div><div className="mt-3 grid gap-3 sm:grid-cols-2"><div className="rounded-lg bg-white p-3 text-[10px] text-slate-600"><strong>Recommendations rated useful ({feedbackAnalysis.recommendationFeedback?.useful?.length || 0})</strong>{feedbackAnalysis.recommendationFeedback?.useful?.map((item, index) => <p key={`${item.recommendation}-${index}`} className="mt-1">{item.recommendation}</p>)}</div><div className="rounded-lg bg-white p-3 text-[10px] text-slate-600"><strong>Recommendations rated not useful ({feedbackAnalysis.recommendationFeedback?.notUseful?.length || 0})</strong>{feedbackAnalysis.recommendationFeedback?.notUseful?.map((item, index) => <p key={`${item.recommendation}-${index}`} className="mt-1">{item.recommendation}</p>)}</div></div><p className="mt-2 text-[10px] text-slate-400">Average rating: {feedbackAnalysis.averageRating ?? '—'} / 5 · usefulness: {feedbackAnalysis.averageUsefulness ?? '—'} / 5 · tasks completed: {feedbackAnalysis.completedTasks ?? 0} · pending: {feedbackAnalysis.pendingTasks ?? 0}</p></section>}

    <div className="mb-3 flex items-center gap-2"><CalendarDays size={16} className="text-indigo-600" /><h2 className="text-sm font-bold text-slate-800">All sessions <span className="ml-1 font-normal text-slate-400">({sessions.length})</span></h2></div>
    {ordered.length ? <div className="space-y-3">{[...ordered].reverse().map((session) => <article key={session._id} className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start"><div className="flex gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-xs font-bold text-indigo-700">{String(session.sessionNumber).padStart(2, '0')}</span><div><h3 className="text-sm font-bold text-slate-800">Session {session.sessionNumber} {session.dataOrigin === 'synthetic_demo' && <span className="ml-1 rounded-full bg-amber-50 px-2 py-1 text-[9px] text-amber-700">Synthetic demo</span>}</h3><p className="mt-1 text-[10px] text-slate-400">{session.date}</p><div className="mt-2 flex flex-wrap gap-1.5">{session.topics.map((topic) => <span key={topic} className="rounded-full bg-slate-100 px-2 py-1 text-[9px] text-slate-600">{topic}</span>)}</div></div></div><span className="inline-flex items-center gap-1.5 self-start rounded-full bg-emerald-50 px-2.5 py-1.5 text-[10px] font-semibold text-emerald-700"><Check size={12} />{session.tasksCompleted ?? session.completed ?? 0} tasks completed</span></div><div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 md:grid-cols-2"><p className="flex items-start gap-2 text-xs leading-5 text-slate-500"><MessageCircle size={14} className="mt-0.5 shrink-0 text-indigo-500" /><span><strong className="text-slate-700">Feedback:</strong> {feedbackFor(session)?.suggestions || session.feedback || 'No feedback recorded yet.'}</span></p><p className="flex items-start gap-2 text-xs leading-5 text-slate-500"><ArrowDownRight size={14} className="mt-0.5 shrink-0 text-amber-500" /><span><strong className="text-slate-700">Recorded recommendation:</strong> {snapshot(session).recommendations?.join('; ') || session.recommendation || 'No recommendation snapshot recorded.'}</span></p></div></article>)}</div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">No sessions yet. Start a conversation from the assistant page.</div>}
  </>
}
