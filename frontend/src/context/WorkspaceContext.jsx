import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { activityApi, agentApi, analyticsApi, feedbackApi, memoryApi, planApi, sessionApi, taskApi, userApi } from '../services/api.js'
import { useAuth } from './AuthContext.jsx'

const WorkspaceContext = createContext(null)

function emptyData(user = null) {
  return {
    user, plans: [], recommendation: null, analytics: null, tasks: [], memory: null,
    sessions: [], feedback: [], memoryHistory: [], activities: [], safetyEvents: [],
  }
}

function formatDate(value) {
  if (!value) return 'Date not recorded'
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value))
}

function makeMemoryItems(memory, feedback = []) {
  if (!memory) return []
  const items = []
  if (memory.learningGoal) items.push({ id: 'learningGoal', type: 'Learning goal', title: 'Learning goal', detail: memory.learningGoal, icon: 'target', memoryField: 'learningGoal' })
  if (memory.currentSkillLevel) items.push({ id: 'currentSkillLevel', type: 'Skill level', title: 'Current skill level', detail: memory.currentSkillLevel, icon: 'focus', memoryField: 'currentSkillLevel', deletable: false })
  memory.strongTopics?.forEach((topic, index) => items.push({ id: `strongTopics-${index}`, type: 'Strong topic', title: topic, detail: 'A topic to keep building on with regular practice.', icon: 'sparkles', memoryField: 'strongTopics', index }))
  memory.weakTopics?.forEach((topic, index) => items.push({ id: `weakTopics-${index}`, type: 'Focus area', title: topic, detail: 'Break this topic into smaller ideas and practice with examples.', icon: 'focus', memoryField: 'weakTopics', index }))
  memory.completedTopics?.forEach((topic, index) => items.push({ id: `completedTopics-${index}`, type: 'Completed topic', title: topic, detail: 'Marked as covered in your learning journey.', icon: 'book', memoryField: 'completedTopics', index }))
  memory.learningPreferences?.forEach((detail, index) => {
    items.push({ id: `learningPreferences-${index}`, type: 'Learning preference', title: `Preference ${index + 1}`, detail, icon: 'book', memoryField: 'learningPreferences', index })
  })
  memory.observations?.forEach((item, index) => items.push({ id: `observations-${index}`, type: 'Learning observation', title: item.topic || 'Agent observation', detail: item.observation, icon: 'sparkles', memoryField: 'observations', index }))
  memory.previousFeedback?.slice(-5).reverse().forEach((item, index) => items.push({ id: `previousFeedback-${index}`, type: 'Previous feedback', title: `Session feedback · ${item.rating || 'No'} / 5`, detail: [item.difficultTopics?.length ? `Difficult topics: ${item.difficultTopics.join(', ')}.` : '', item.difficultyLevel ? `Difficulty: ${item.difficultyLevel.replaceAll('_', ' ')}.` : '', item.suggestion].filter(Boolean).join(' ') || 'Feedback recorded.', icon: 'message', editable: false }))
  memory.previousRecommendations?.slice(-5).reverse().forEach((item, index) => items.push({ id: `previousRecommendations-${index}`, type: 'Previous recommendation', title: item.taskTitle, detail: [item.topic, item.reason].filter(Boolean).join(' · '), icon: 'book', editable: false }))
  if (feedback[0]?.suggestions && !items.some((item) => item.type === 'Previous feedback')) {
    items.push({ id: `feedback-${feedback[0]._id}`, type: 'Previous feedback', title: 'Recent session feedback', detail: feedback[0].suggestions, icon: 'message', memoryField: 'learningPreferences', index: memory.learningPreferences?.length || 0 })
  }
  return items
}

function normalizeData({ user, plans, tasks, memory, sessions, feedback, activities, safetyEvents, recommendation, memoryHistory, feedbackAnalysis, analytics }) {
  const feedbackBySession = new Map(feedback.map((item) => [String(item.sessionId), item]))
  return {
    user, recommendation, memoryHistory, feedbackAnalysis, analytics,
    plans,
    tasks: tasks.map((task) => ({ ...task, id: task._id, duration: `${task.estimatedDuration} min`, done: task.status === 'completed' })),
    memory,
    sessions: sessions.map((session) => {
      const sessionFeedback = feedbackBySession.get(String(session._id))
      const assistantMessages = session.messages?.filter((message) => message.role === 'assistant') || []
      return { ...session, date: formatDate(session.createdAt), topics: session.topicsCovered, completed: session.tasksCompleted || 0, feedback: sessionFeedback?.suggestions || assistantMessages[0]?.content || 'No feedback recorded yet.', recommendation: assistantMessages[1]?.content || 'Keep practicing a little at a time.' }
    }),
    feedback,
    activities: activities.map((item) => ({ ...item, id: item._id, tool: item.toolName, result: item.resultSummary, time: new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(item.timestamp)), status: item.status === 'in_review' ? 'In review' : item.status === 'failed' ? 'Failed' : 'Completed' })),
    safetyEvents,
  }
}

export function WorkspaceProvider({ children }) {
  const { user: authUser, loading: authLoading } = useAuth()
  const [data, setData] = useState(() => emptyData())
  const [source] = useState('backend')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [toast, setToast] = useState(null)

  const notify = useCallback((message, kind = 'success') => {
    setToast({ message, kind })
    window.clearTimeout(notify.timer)
    notify.timer = window.setTimeout(() => setToast(null), 3200)
  }, [])

  const loadRemote = useCallback(async (userId) => {
    const [user, plans, tasks, sessions, feedback, activities, safetyEvents, feedbackAnalysis, analytics] = await Promise.all([
      userApi.get(userId), planApi.list(userId), taskApi.list(userId),
      sessionApi.list(userId), feedbackApi.list(userId), activityApi.logs(userId), activityApi.safetyEvents(userId), feedbackApi.analysis(userId).catch(() => null), analyticsApi.get(userId).catch(() => null),
    ])
    const recommendation = await agentApi.recommendation().catch(() => null)
    const [memory, memoryHistory] = await Promise.all([memoryApi.get(userId), memoryApi.history(userId).catch(() => [])])
    const workspace = normalizeData({ user, plans, tasks, memory, sessions, feedback, activities, safetyEvents, recommendation, memoryHistory, feedbackAnalysis, analytics })
    setData(workspace)
    return workspace
  }, [])

  const refreshRecommendation = useCallback(async () => {
    if (source !== 'backend') return null
    try {
      const recommendation = await agentApi.recommendation()
      const [memory, memoryHistory, feedbackAnalysis, analytics] = await Promise.all([memoryApi.get(data.user._id), memoryApi.history(data.user._id), feedbackApi.analysis(data.user._id).catch(() => null), analyticsApi.get(data.user._id).catch(() => null)])
      setData((current) => ({ ...current, recommendation, memory, memoryHistory, feedbackAnalysis, analytics }))
      return recommendation
    } catch { return null }
  }, [data.user?._id, source])

  const refreshWorkspaceData = useCallback(async () => {
    if (source !== 'backend' || !data.user?._id) return false
    try { await loadRemote(data.user._id); return true }
    catch { notify('Could not refresh the workspace after the agent action.', 'error'); return false }
  }, [data.user?._id, loadRemote, notify, source])

  const refresh = useCallback(async () => {
    if (authLoading) return
    setLoading(true)
    if (!authUser?._id) {
      setData(emptyData())
      setError('')
      setLoading(false)
      return
    }
    try {
      await loadRemote(authUser._id)
      setError('')
    } catch (requestError) {
      setData(emptyData(authUser))
      setError(requestError.response?.data?.message || 'Your workspace could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [authLoading, authUser, loadRemote])

  useEffect(() => { void refresh() }, [refresh])

  const persistTask = useCallback(async (id, changes) => {
    const previous = data.tasks
    const next = previous.map((task) => task.id === id || task._id === id ? { ...task, ...changes, done: (changes.status ?? task.status) === 'completed' } : task)
    setData((current) => ({ ...current, tasks: next }))
    try {
      if (source === 'backend') {
        const updated = await taskApi.update(id, changes)
        setData((current) => ({ ...current, tasks: current.tasks.map((task) => task.id === id ? { ...updated, id: updated._id, duration: `${updated.estimatedDuration} min`, done: updated.status === 'completed' } : task) }))
      }
      void refreshRecommendation()
      notify(changes.status === 'completed' ? 'Task marked complete.' : 'Task updated.')
      return true
    } catch (requestError) {
      setData((current) => ({ ...current, tasks: previous }))
      notify(requestError.response?.data?.message || 'Could not save this task.', 'error')
      return false
    }
  }, [data.tasks, notify, refreshRecommendation, source])

  const createTask = useCallback(async (payload) => {
    try {
      if (source === 'backend') {
        const task = await taskApi.create(payload)
        setData((current) => ({ ...current, tasks: [...current.tasks, { ...task, id: task._id, duration: `${task.estimatedDuration} min`, done: task.status === 'completed' }] }))
      } else {
        const id = `local-task-${Date.now()}`
        const task = { ...payload, _id: id, id, duration: `${payload.estimatedDuration} min`, done: false }
        setData((current) => ({ ...current, tasks: [...current.tasks, task] }))
      }
      void refreshRecommendation()
      notify('Study task added.')
      return true
    } catch (requestError) { notify(requestError.response?.data?.message || 'Could not add the task.', 'error'); return false }
  }, [notify, refreshRecommendation, source])

  const deleteTask = useCallback(async (id) => {
    try {
      if (source === 'backend') await taskApi.remove(id)
      setData((current) => ({ ...current, tasks: current.tasks.filter((task) => task.id !== id) }))
      void refreshRecommendation()
      notify('Study task deleted.')
    } catch (requestError) { notify(requestError.response?.data?.message || 'Could not delete the task.', 'error') }
  }, [notify, refreshRecommendation, source])

  const saveMemoryItem = useCallback(async (item, detail) => {
    const current = data.memory || { learningGoal: '', strongTopics: [], weakTopics: [], completedTopics: [], learningPreferences: [], observations: [] }
    const updated = { ...current }
    if (item.memoryField === 'learningGoal' || item.memoryField === 'currentSkillLevel') updated[item.memoryField] = detail
    else if (item.memoryField === 'observations') {
      const values = [...(updated.observations || [])]
      values[item.index] = { ...values[item.index], observation: detail }
      updated.observations = values
    }
    else {
      const values = [...(updated[item.memoryField] || [])]
      if (item.index >= values.length) values.push(detail)
      else values[item.index] = detail
      updated[item.memoryField] = values
    }
    try {
      const saved = source === 'backend' ? await memoryApi.update(data.user._id, updated) : updated
      const memoryHistory = source === 'backend' ? await memoryApi.history(data.user._id) : data.memoryHistory
      setData((previous) => ({ ...previous, memory: saved, memoryHistory, ...(item.memoryField === 'currentSkillLevel' ? { user: { ...previous.user, currentSkillLevel: detail } } : {}) }))
      notify('Memory updated.')
    } catch (requestError) { notify(requestError.response?.data?.message || 'Could not update memory.', 'error') }
  }, [data.memory, data.memoryHistory, data.user?._id, notify, source])

  const removeMemoryItem = useCallback(async (item) => {
    const current = data.memory || { learningGoal: '', strongTopics: [], weakTopics: [], completedTopics: [], learningPreferences: [], observations: [] }
    const updated = { ...current }
    if (item.memoryField === 'learningGoal' || item.memoryField === 'currentSkillLevel') updated[item.memoryField] = ''
    else updated[item.memoryField] = (updated[item.memoryField] || []).filter((_value, index) => index !== item.index)
    try {
      const saved = source === 'backend' ? await memoryApi.update(data.user._id, updated) : updated
      const memoryHistory = source === 'backend' ? await memoryApi.history(data.user._id) : data.memoryHistory
      setData((previous) => ({ ...previous, memory: saved, memoryHistory }))
      notify('Memory removed.')
    } catch (requestError) { notify(requestError.response?.data?.message || 'Could not remove memory.', 'error') }
  }, [data.memory, data.memoryHistory, data.user?._id, notify, source])

  const clearMemory = useCallback(async () => {
    try {
      if (source === 'backend') {
        await memoryApi.clear(data.user._id)
        const memoryHistory = await memoryApi.history(data.user._id)
        setData((current) => ({ ...current, memory: null, memoryHistory, user: { ...current.user, learningGoal: '' } }))
      } else setData((current) => ({ ...current, memory: null, memoryHistory: [] }))
      notify('Long-term memory cleared.')
      return true
    } catch (requestError) { notify(requestError.response?.data?.message || 'Could not clear memory.', 'error'); return false }
  }, [data.user?._id, notify, source])

  const addMemoryItem = useCallback(async () => {
    const current = data.memory || { learningGoal: '', strongTopics: [], weakTopics: [], completedTopics: [], learningPreferences: [], observations: [] }
    const updated = { ...current, learningPreferences: [...(current.learningPreferences || []), 'Add a learning preference.'] }
    try {
      const saved = source === 'backend' ? await memoryApi.update(data.user._id, updated) : updated
      const memoryHistory = source === 'backend' ? await memoryApi.history(data.user._id) : data.memoryHistory
      setData((previous) => ({ ...previous, memory: saved, memoryHistory }))
      notify('Memory added.')
    } catch (requestError) { notify(requestError.response?.data?.message || 'Could not add memory.', 'error') }
  }, [data.memory, data.user?._id, notify, source])

  const saveProfile = useCallback(async (payload) => {
    try {
      const user = source === 'backend' ? await userApi.update(data.user._id, payload) : { ...data.user, ...payload }
      setData((current) => ({ ...current, user }))
      notify('Profile saved.')
      return true
    } catch (requestError) { notify(requestError.response?.data?.message || 'Could not save profile.', 'error'); return false }
  }, [data.user?._id, notify, source])

  const createPlan = useCallback(async (payload) => {
    try {
      const plan = source === 'backend' ? await planApi.create(payload) : { ...payload, _id: `local-plan-${Date.now()}` }
      setData((current) => ({ ...current, plans: [...current.plans, plan] }))
      notify('Learning plan created.')
      return plan
    } catch (requestError) { notify(requestError.response?.data?.message || 'Could not create plan.', 'error'); return null }
  }, [data.memoryHistory, data.user?._id, notify, source])

  const updatePlan = useCallback(async (id, changes) => {
    try {
      const plan = source === 'backend' ? await planApi.update(id, changes) : { ...data.plans.find((item) => item._id === id), ...changes }
      setData((current) => ({ ...current, plans: current.plans.map((item) => item._id === id ? plan : item) }))
      notify('Learning plan updated.')
      return true
    } catch (requestError) { notify(requestError.response?.data?.message || 'Could not update plan.', 'error'); return false }
  }, [data.plans, notify, source])

  const deletePlan = useCallback(async (id) => {
    try {
      if (source === 'backend') await planApi.remove(id)
      setData((current) => ({ ...current, plans: current.plans.filter((item) => item._id !== id), tasks: current.tasks.filter((task) => task.learningPlanId !== id) }))
      void refreshRecommendation()
      notify('Learning plan deleted.')
      return true
    } catch (requestError) { notify(requestError.response?.data?.message || 'Could not delete plan.', 'error'); return false }
  }, [notify, refreshRecommendation, source])

  const recordFeedback = useCallback(async (payload) => {
    try {
      const item = source === 'backend' ? await feedbackApi.create(payload) : { ...payload, _id: `local-feedback-${Date.now()}`, createdAt: new Date().toISOString() }
      setData((current) => ({ ...current, feedback: [item, ...current.feedback] }))
      if (source === 'backend') void loadRemote(data.user._id).catch(() => {})
      void refreshRecommendation()
      notify(source === 'backend' ? 'Session feedback saved.' : 'Feedback saved to this local demo session.')
      return true
    } catch (requestError) { notify(requestError.response?.data?.message || 'Could not save feedback.', 'error'); return false }
  }, [data.user?._id, loadRemote, notify, refreshRecommendation, source])

  const memoryItems = useMemo(() => makeMemoryItems(data.memory, data.feedback), [data.feedback, data.memory])
  const value = useMemo(() => ({ ...data, source, loading, error, toast, memoryItems, notify, refresh, refreshWorkspaceData, refreshRecommendation, persistTask, createTask, deleteTask, saveMemoryItem, removeMemoryItem, addMemoryItem, clearMemory, saveProfile, createPlan, updatePlan, deletePlan, recordFeedback, dismissToast: () => setToast(null) }), [data, source, loading, error, toast, memoryItems, notify, refresh, refreshWorkspaceData, refreshRecommendation, persistTask, createTask, deleteTask, saveMemoryItem, removeMemoryItem, addMemoryItem, clearMemory, saveProfile, createPlan, updatePlan, deletePlan, recordFeedback])

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
}

export function useWorkspace() {
  const value = useContext(WorkspaceContext)
  if (!value) throw new Error('useWorkspace must be used within WorkspaceProvider.')
  return value
}
