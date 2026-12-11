import { useEffect, useMemo, useState } from 'react'
import { Activity, BookOpenCheck, CalendarDays, CheckCircle2, TrendingUp } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ProgressChart, TaskSplitChart, TopicChart } from '../components/Charts.jsx'
import { EmptyState, LoadingState, PageHeader, StatCard } from '../components/ui.jsx'
import { useWorkspace } from '../context/WorkspaceContext.jsx'
import { analyticsApi } from '../services/api.js'

const palette = ['#635bdb', '#a5b4fc', '#e8eaf2']
const tooltipStyle = { border: '1px solid #e8eaf0', borderRadius: 12, fontSize: 11 }

function localSummary({ tasks, sessions, user, feedback }) {
  const completed = tasks.filter((task) => task.status === 'completed').length
  const topics = [...new Set(tasks.map((task) => task.topic))].map((topic) => {
    const group = tasks.filter((task) => task.topic === topic)
    const done = group.filter((task) => task.status === 'completed').length
    return { topic, totalTasks: group.length, completedTasks: done, score: group.length ? Math.round(done * 100 / group.length) : 0, completionPercent: group.length ? Math.round(done * 100 / group.length) : 0, focus: false }
  })
  return {
    overview: { totalTasks: tasks.length, completedTasks: completed, pendingTasks: tasks.length - completed, completionPercent: tasks.length ? Math.round(completed * 100 / tasks.length) : 0, learningGoal: user?.learningGoal || '', sessionCount: sessions.length, feedbackCount: feedback.length, averageRating: null, averageUsefulness: null },
    weeklyActivity: [],
    taskBreakdown: [{ name: 'Completed', value: completed, fill: palette[0] }, { name: 'In progress', value: tasks.filter((task) => task.status === 'in_progress').length, fill: palette[1] }, { name: 'Pending', value: tasks.filter((task) => task.status === 'pending').length, fill: palette[2] }],
    topics, strongTopics: [], weakTopics: [],
    sessionHistory: sessions.map((item) => ({ sessionNumber: item.sessionNumber, title: item.title, date: item.createdAt, tasksCompleted: item.tasksCompleted, topicsCovered: item.topics, dataOrigin: 'synthetic_demo', recommendations: [item.recommendation] })),
    feedbackTrend: [], recentRecommendations: sessions.slice(-5).reverse().map((item) => ({ title: item.recommendation, date: item.createdAt, source: 'synthetic_demo' })),
    activityTimeline: [], rangeDays: 90,
    provenance: { includesSyntheticData: true, sessionRecords: { synthetic_demo: sessions.length }, taskRecords: { synthetic_demo: tasks.length } },
  }
}

export default function AnalyticsPage() {
  const { analytics, user, tasks, sessions, feedback, activities, source, loading, error } = useWorkspace()
  const [days, setDays] = useState(90)
  const [remoteData, setRemoteData] = useState(analytics)
  const [requesting, setRequesting] = useState(false)
  const [requestError, setRequestError] = useState('')
  useEffect(() => { setRemoteData(analytics) }, [analytics])
  const changeRange = async (value) => {
    const next = Number(value)
    setDays(next)
    if (source !== 'backend' || !user?._id) return
    setRequesting(true)
    setRequestError('')
    try { setRemoteData(await analyticsApi.get(user._id, next)) }
    catch (requestError) { setRequestError(requestError.response?.data?.message || 'Could not load analytics for this range.') }
    finally { setRequesting(false) }
  }
  const data = source === 'backend' ? remoteData : localSummary({ tasks, sessions, user, feedback })
  const totalSessions = data?.sessionHistory?.length || 0
  const timeline = useMemo(() => source === 'backend' ? (data?.activityTimeline || []) : [...activities].map((item) => ({ id: item.id, title: item.action, detail: item.result, type: item.tool, createdAt: item.timestamp, source: 'synthetic_demo', status: item.status })), [activities, data?.activityTimeline, source])
  const sessionChart = [...(data?.sessionHistory || [])].sort((a, b) => a.sessionNumber - b.sessionNumber).map((item) => ({ session: `S${item.sessionNumber}`, completed: item.tasksCompleted || 0 }))
  if (loading && !data) return <LoadingState />
  return <>
    <PageHeader eyebrow={source === 'backend' ? 'Database-backed profile analytics' : 'Local synthetic demo analytics'} title="Progress analytics" description="Explore saved task, topic, session, feedback, and agent activity records. Estimated task minutes are estimates; this app does not track time spent." action={<label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[10px] text-slate-500">Range<select value={days} onChange={(event) => void changeRange(event.target.value)} className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-700"><option value={7}>7 days</option><option value={30}>30 days</option><option value={90}>90 days</option></select></label>} />
    {source === 'local-demo' && <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">Backend data is unavailable. Values on this page are derived from local synthetic demo fixtures, not actual database activity. {error}</div>}
    {data?.provenance?.includesSyntheticData && source === 'backend' && <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">This date range includes explicitly labelled synthetic demo sessions or tasks. The charts summarize stored records and do not represent measured user improvement.</div>}
    {data?.overview.learningGoal && <div className="mb-5 rounded-xl border border-indigo-100 bg-indigo-50/60 p-4"><p className="text-[9px] font-bold uppercase tracking-wider text-indigo-600">Current learning goal</p><p className="mt-1 text-sm font-semibold text-slate-800">{data.overview.learningGoal}</p></div>}
    {(requestError || (source === 'backend' && !data)) && <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{requestError || 'Analytics could not be loaded from the backend.'}</div>}
    {requesting && <div className="mb-3"><LoadingState /></div>}
    {data && <>
      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4"><StatCard icon={BookOpenCheck} label="Total tasks" value={data.overview.totalTasks} detail={`${data.overview.pendingTasks} pending`} /><StatCard icon={CheckCircle2} label="Completed" value={data.overview.completedTasks} detail={`${data.overview.completionPercent}% of saved tasks`} tone="teal" /><StatCard icon={CalendarDays} label="Sessions" value={source === 'backend' ? totalSessions : sessions.length} detail={`${days}-day history range`} tone="violet" /><StatCard icon={TrendingUp} label="Average feedback rating" value={data.overview.averageRating == null ? '—' : `${data.overview.averageRating}/5`} detail={data.overview.feedbackCount ? `${data.overview.averageUsefulness}/5 usefulness` : 'No feedback in this range'} tone="amber" /></section>
      <section className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-[1.4fr_1fr]"><article className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><h2 className="text-sm font-bold text-slate-800">Weekly learning activity</h2><p className="mt-1 text-[10px] text-slate-400">Completed tasks by recorded completion day</p><div className="mt-4">{source === 'backend' ? <ProgressChart type="bar" data={data.weeklyActivity} dataKey="completedTasks" valueLabel="completed tasks" height={250} /> : <EmptyState title="No local completion timestamps" description="Load the backend demo workspace to view saved completion dates." />}</div><p className="mt-2 text-right text-[10px] text-slate-400">Estimated minutes use each task’s estimate; no time tracker is implemented.</p></article><article className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><h2 className="text-sm font-bold text-slate-800">Task status</h2><p className="mt-1 text-[10px] text-slate-400">Current saved task totals</p><div className="mt-5 flex justify-center"><TaskSplitChart data={data.taskBreakdown} /></div></article></section>
      <section className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-[1.1fr_.9fr]"><article className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><h2 className="text-sm font-bold text-slate-800">Topic-wise task completion</h2><p className="mt-1 text-[10px] text-slate-400">Completion share by topic; feedback mentions are highlighted</p><div className="mt-4"><TopicChart data={data.topics} metric="Task completion" height={260} /></div><div className="mt-3 flex flex-wrap gap-2 text-[10px]">{(data.weakTopics || []).map((topic) => <span key={topic} className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-800">Focus: {topic}</span>)}{(data.strongTopics || []).map((topic) => <span key={topic} className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-800">Strength: {topic}</span>)}</div></article><article className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><h2 className="text-sm font-bold text-slate-800">Session-by-session activity</h2><p className="mt-1 text-[10px] text-slate-400">Tasks completed as recorded on sessions</p>{sessionChart.length ? <div className="mt-4 h-[260px]"><ResponsiveContainer width="100%" height="100%"><BarChart data={sessionChart}><CartesianGrid vertical={false} stroke="#eef0f5" strokeDasharray="3 3" /><XAxis dataKey="session" tick={{ fontSize: 10 }} /><YAxis allowDecimals={false} tick={{ fontSize: 10 }} /><Tooltip contentStyle={tooltipStyle} /><Bar dataKey="completed" name="Completed tasks" fill="#635bdb" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer></div> : <EmptyState title="No sessions in this range" description="Session activity will show here after saved learning sessions are created." />}</article></section>
      <section className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-2"><article className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><h2 className="text-sm font-bold text-slate-800">Feedback trend</h2><p className="mt-1 text-[10px] text-slate-400">Saved rating and usefulness per session</p>{data.feedbackTrend?.length ? <div className="mt-4 h-[220px]"><ResponsiveContainer width="100%" height="100%"><LineChart data={data.feedbackTrend}><CartesianGrid vertical={false} stroke="#eef0f5" strokeDasharray="3 3" /><XAxis dataKey="sessionNumber" tick={{ fontSize: 10 }} /><YAxis domain={[1, 5]} tick={{ fontSize: 10 }} /><Tooltip contentStyle={tooltipStyle} /><Line type="monotone" dataKey="rating" name="Rating" stroke="#635bdb" /><Line type="monotone" dataKey="usefulness" name="Usefulness" stroke="#14b8a6" /></LineChart></ResponsiveContainer></div> : <EmptyState title="No feedback trend yet" description="Submit session feedback to see ratings over time." />}</article><article className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><h2 className="text-sm font-bold text-slate-800">Recent recommendations</h2><p className="mt-1 text-[10px] text-slate-400">Stored recommendations and their reasons</p>{data.recentRecommendations?.length ? <div className="mt-4 space-y-2">{data.recentRecommendations.slice(0, 6).map((item, index) => <div key={`${item.title}-${index}`} className="rounded-xl bg-slate-50 p-3"><p className="text-xs font-semibold text-slate-700">{item.title}</p>{item.reason && <p className="mt-1 text-[10px] leading-4 text-slate-500">{item.reason}</p>}<p className="mt-1 text-[9px] text-slate-400">{item.date ? new Date(item.date).toLocaleString() : 'Date not recorded'}{item.source === 'synthetic_demo' ? ' · Synthetic demo' : ''}</p></div>)}</div> : <EmptyState title="No recommendations recorded" description="Ask PrepMate for a next task to begin a recommendation history." />}</article></section>
      <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><div className="flex items-center gap-2"><Activity size={16} className="text-indigo-600" /><div><h2 className="text-sm font-bold text-slate-800">Agent activity timeline</h2><p className="mt-1 text-[10px] text-slate-400">Requests, session messages, tool actions, task completions, memory updates, and safety events · up to 200 records</p></div></div>{timeline.length ? <div className="mt-4 space-y-3">{timeline.slice(0, 30).map((item) => <article key={item.id} className="relative border-l border-indigo-100 pb-1 pl-4"><span className="absolute -left-[5px] top-1 size-2 rounded-full bg-indigo-400" /><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-xs font-semibold capitalize text-slate-700">{String(item.title).replaceAll('_', ' ')}</h3><time className="text-[9px] text-slate-400">{item.createdAt ? new Date(item.createdAt).toLocaleString() : 'Time not recorded'}{item.source === 'synthetic_demo' ? ' · Synthetic demo' : ''}</time></div><p className="mt-1 text-[10px] leading-4 text-slate-500">{item.detail || item.type}{item.status ? ` · ${item.status}` : ''}</p></article>)}</div> : <EmptyState title="No activity recorded" description="Agent and learning events will appear as you use the workspace." />}</section>
    </>}
  </>
}
