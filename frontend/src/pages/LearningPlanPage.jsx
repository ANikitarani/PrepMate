import { useEffect, useMemo, useState } from 'react'
import { Check, ListFilter, Plus, Trash2 } from 'lucide-react'
import { ConfirmationDialog, PageHeader, ProgressCard, TaskCard } from '../components/ui.jsx'
import { useWorkspace } from '../context/WorkspaceContext.jsx'

export default function LearningPlanPage() {
  const { user, plans, tasks, source, persistTask, createTask, createPlan, updatePlan, deletePlan, deleteTask } = useWorkspace()
  const [status, setStatus] = useState('All tasks')
  const [topic, setTopic] = useState('All topics')
  const [difficulty, setDifficulty] = useState('All levels')
  const [selectedPlanId, setSelectedPlanId] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const activePlan = plans.find((plan) => String(plan._id) === selectedPlanId) || plans[0]

  useEffect(() => {
    if (!selectedPlanId && plans[0]) setSelectedPlanId(String(plans[0]._id))
    if (selectedPlanId && !plans.some((plan) => String(plan._id) === selectedPlanId)) setSelectedPlanId(String(plans[0]?._id || ''))
  }, [plans, selectedPlanId])

  const planTasks = tasks.filter((task) => !activePlan || String(task.learningPlanId) === String(activePlan._id))
  const topics = ['All topics', ...new Set(planTasks.map((task) => task.topic))]
  const filtered = useMemo(() => planTasks.filter((task) => (status === 'All tasks' || (status === 'Completed' ? task.done : !task.done)) && (topic === 'All topics' || task.topic === topic) && (difficulty === 'All levels' || task.difficulty === difficulty)), [planTasks, status, topic, difficulty])
  const complete = planTasks.filter((task) => task.done).length
  const createNewPlan = async () => {
    if (!user?._id && source === 'backend') return
    const plan = await createPlan({ userId: user?._id, title: `Placement plan ${plans.length + 1}`, description: 'A focused roadmap for your next placement milestone.', targetRole: 'Software Engineer', status: 'active' })
    if (plan) setSelectedPlanId(String(plan._id))
  }
  const addTask = () => {
    if (!activePlan) return
    void createTask({ userId: user?._id, learningPlanId: activePlan._id, title: 'Review a recent interview question', description: 'Write down one thing you learned and one thing to practice next.', topic: 'Interview practice', difficulty: 'Easy', priority: 'Medium', estimatedDuration: 20, status: 'pending' })
  }

  return <>
    <PageHeader eyebrow={source === 'backend' ? 'Saved to your demo workspace' : 'Local demo plan'} title="My learning plan" description="A clear set of focused steps shaped around your placement goal." action={<div className="flex flex-wrap gap-2"><button onClick={createNewPlan} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-600 hover:border-indigo-200 hover:text-indigo-600"><Plus size={14} /> New plan</button><button onClick={addTask} disabled={!activePlan} className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"><Plus size={14} /> Add task</button></div>} />
    {plans.length > 1 && <div className="mb-4 flex flex-wrap items-center gap-2"><label htmlFor="active-plan" className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Plan</label><select id="active-plan" value={selectedPlanId} onChange={(event) => setSelectedPlanId(event.target.value)} className="max-w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700">{plans.map((plan) => <option key={plan._id} value={plan._id}>{plan.title}</option>)}</select>{activePlan && <button onClick={() => setConfirmDelete(true)} className="inline-flex items-center gap-1 rounded-lg px-2 py-2 text-[10px] font-semibold text-rose-500 hover:bg-rose-50"><Trash2 size={12} /> Delete plan</button>}</div>}
    {activePlan && <div className="mb-5 grid gap-4 lg:grid-cols-[1fr_300px]"><div className="rounded-2xl border border-indigo-100 bg-gradient-to-r from-indigo-50 to-violet-50 p-5"><div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><span className="grid size-8 place-items-center rounded-lg bg-white text-indigo-600 shadow-sm"><Check size={15} /></span><h2 className="text-sm font-bold text-slate-800">{activePlan.title}</h2></div><select aria-label="Learning plan status" value={activePlan.status} onChange={(event) => void updatePlan(activePlan._id, { status: event.target.value })} className="rounded-lg border border-indigo-100 bg-white px-2.5 py-1.5 text-[10px] font-semibold capitalize text-indigo-700"><option value="active">Active</option><option value="paused">Paused</option><option value="completed">Completed</option><option value="archived">Archived</option></select></div><p className="mt-2 text-xs leading-5 text-slate-500">{activePlan.description || 'Each completed task is a small step toward interview-ready confidence.'}</p><p className="mt-3 text-[10px] font-medium text-indigo-600">{source === 'backend' ? 'Progress and task changes are saved to the demo database.' : 'Changes are stored in this local demo session.'}</p></div><div className="rounded-2xl border border-slate-200 bg-white p-5"><ProgressCard value={planTasks.length ? Math.round((complete / planTasks.length) * 100) : 0} label={`${complete} of ${planTasks.length} tasks complete`} compact /></div></div>}
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_3px_16px_rgba(28,39,73,.035)] sm:p-5"><div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div className="flex items-center gap-2"><ListFilter className="text-slate-400" size={16} /><h2 className="text-sm font-bold text-slate-800">Your tasks <span className="ml-1 font-normal text-slate-400">({filtered.length})</span></h2></div><div className="flex flex-wrap gap-2"><select aria-label="Filter tasks by status" value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-600"><option>All tasks</option><option>Pending</option><option>Completed</option></select><select aria-label="Filter tasks by topic" value={topic} onChange={(event) => setTopic(event.target.value)} className="max-w-36 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-600">{topics.map((item) => <option key={item}>{item}</option>)}</select><select aria-label="Filter tasks by difficulty" value={difficulty} onChange={(event) => setDifficulty(event.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-600"><option>All levels</option><option>Easy</option><option>Medium</option><option>Hard</option></select></div></div><div className="grid gap-3 lg:grid-cols-2">{filtered.map((task) => <TaskCard key={task.id} task={task} onToggle={(id) => void persistTask(id, { status: task.done ? 'pending' : 'completed' })} onDelete={(id) => void deleteTask(id)} />)}</div>{filtered.length === 0 && <div className="py-12 text-center"><p className="text-sm font-semibold text-slate-700">{planTasks.length ? 'No tasks match these filters' : 'No tasks in this plan yet'}</p><p className="mt-1 text-xs text-slate-400">{planTasks.length ? 'Try changing one of the filters above.' : 'Use Add task to create a first task.'}</p></div>}</section>
    <p className="mt-4 text-center text-[10px] text-slate-400">Sample learning plan · Task data is synthetic demo content.</p>
    <ConfirmationDialog open={confirmDelete} title="Delete this learning plan?" description="The plan and its tasks will be removed from the demo workspace. This action cannot be undone." confirmLabel="Delete plan" destructive onCancel={() => setConfirmDelete(false)} onConfirm={async () => { if (activePlan) await deletePlan(activePlan._id); setConfirmDelete(false) }} />
  </>
}
