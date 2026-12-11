const dayKey = (date) => new Date(date).toISOString().slice(0, 10)

export function buildWeeklyActivity(tasks = [], now = new Date()) {
  const result = []
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 6))
  for (let offset = 0; offset < 7; offset += 1) {
    const date = new Date(start)
    date.setUTCDate(start.getUTCDate() + offset)
    result.push({ date: dayKey(date), day: new Intl.DateTimeFormat('en', { weekday: 'short', timeZone: 'UTC' }).format(date), completedTasks: 0, estimatedMinutes: 0 })
  }
  const byDate = new Map(result.map((item) => [item.date, item]))
  for (const task of tasks) {
    if (task.status !== 'completed' || !task.completedAt) continue
    const item = byDate.get(dayKey(task.completedAt))
    if (!item) continue
    item.completedTasks += 1
    item.estimatedMinutes += Number(task.estimatedDuration) || 0
  }
  return result
}

export function calculateCompletion(total, completed) {
  return total ? Math.round((completed / total) * 100) : 0
}

export function toTopicAnalytics(groups = [], difficultTopics = []) {
  const byTopic = new Map()
  for (const item of groups) {
    const topic = String(item._id.topic || 'Unassigned')
    const current = byTopic.get(topic) || { topic, totalTasks: 0, completedTasks: 0, pendingTasks: 0, syntheticTasks: 0 }
    current.totalTasks += item.count
    if (item._id.status === 'completed') current.completedTasks += item.count
    else current.pendingTasks += item.count
    if (item._id.dataOrigin === 'synthetic_demo') current.syntheticTasks += item.count
    byTopic.set(topic, current)
  }
  return [...byTopic.values()].map((item) => {
    const difficultMentions = difficultTopics.find((entry) => entry.topic.toLowerCase() === item.topic.toLowerCase())?.count || 0
    return { ...item, completionPercent: calculateCompletion(item.totalTasks, item.completedTasks), difficultMentions, focus: difficultMentions > 0 }
  }).sort((a, b) => b.difficultMentions - a.difficultMentions || a.topic.localeCompare(b.topic))
}

export function buildActivityTimeline({ sessions = [], tasks = [], plans = [], feedback = [], memoryEvents = [], logs = [], safetyEvents = [], startTime }) {
  const events = []
  for (const session of sessions) {
    events.push({ id: `session-${session._id}`, type: 'session_started', title: 'Learning session', detail: session.title, createdAt: session.createdAt, source: session.dataOrigin || 'user', sessionId: String(session._id), sessionNumber: session.sessionNumber })
    for (const [messageIndex, message] of (session.messages || []).slice(-10).entries()) {
      events.push({
        id: `message-${session._id}-${messageIndex}`,
        type: message.role === 'user' ? 'user_request' : 'agent_response',
        title: message.role === 'user' ? 'User request' : 'Agent response',
        detail: String(message.content || '').slice(0, 500), createdAt: message.createdAt || session.updatedAt,
        source: session.dataOrigin || 'user', sessionId: String(session._id), sessionNumber: session.sessionNumber,
      })
    }
  }
  for (const task of tasks) {
    events.push({ id: `task-created-${task._id}`, type: 'task_created', title: 'Study task added', detail: `${task.title} · ${task.topic}`, createdAt: task.createdAt, source: task.dataOrigin || 'user' })
    if (task.completedAt) events.push({ id: `task-completed-${task._id}`, type: 'task_completed', title: 'Task completed', detail: `${task.title} · ${task.topic}`, createdAt: task.completedAt, source: task.dataOrigin || 'user' })
    else if (new Date(task.updatedAt) > new Date(task.createdAt)) events.push({ id: `task-updated-${task._id}`, type: 'task_updated', title: 'Study task updated', detail: `${task.title} · ${task.status}`, createdAt: task.updatedAt, source: task.dataOrigin || 'user' })
  }
  for (const plan of plans) events.push({ id: `plan-${plan._id}`, type: 'plan_created', title: 'Learning plan saved', detail: `${plan.title} · ${plan.status}`, createdAt: plan.createdAt, source: plan.dataOrigin || 'user' })
  for (const item of feedback) events.push({ id: `feedback-${item._id}`, type: 'session_feedback', title: 'Session feedback recorded', detail: `Rating ${item.rating}/5 · usefulness ${item.usefulness}/5${item.difficultTopics?.length ? ` · difficult topics: ${item.difficultTopics.join(', ')}` : ''}`, createdAt: item.createdAt, source: item.dataOrigin || 'user', sessionId: String(item.sessionId) })
  for (const event of memoryEvents) events.push({ id: `memory-${event._id}`, type: 'memory_update', title: 'Learning memory updated', detail: event.summary, createdAt: event.createdAt, source: event.dataOrigin || 'user' })
  for (const log of logs) events.push({ id: `action-${log._id}`, type: 'agent_action', title: log.action, detail: [log.decisionSummary, log.resultSummary].filter(Boolean).join(' · '), createdAt: log.timestamp, source: log.dataOrigin || 'user', status: log.status, toolName: log.toolName })
  for (const event of safetyEvents) events.push({ id: `safety-${event._id}`, type: 'safety_event', title: event.eventType.replaceAll('_', ' '), detail: event.description, createdAt: event.timestamp, source: event.dataOrigin || 'user', status: event.status })
  return events.filter((event) => !startTime || new Date(event.createdAt) >= startTime).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 200)
}
