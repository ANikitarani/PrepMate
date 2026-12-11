import AgentMemory from '../models/AgentMemory.js'
import AgentMemoryEvent from '../models/AgentMemoryEvent.js'
import StudyTask from '../models/StudyTask.js'

export const userEditableMemoryFields = ['learningGoal', 'currentSkillLevel', 'strongTopics', 'weakTopics', 'preferredLearningStyle', 'completedTopics', 'learningPreferences', 'observations']

export function scrubMemoryValue(value) {
  if (typeof value === 'string') return value
    .replace(/\b(password|passphrase|api[_ -]?key|secret|access[_ -]?token|refresh[_ -]?token)\b\s*[:=]\s*("[^"]*"|'[^']*'|[^\s,;]+)/gi, '$1=[redacted]')
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]{12,}={0,2}/gi, 'Bearer [redacted]')
    .replace(/\bsk-[A-Za-z0-9_-]{20,}\b/g, '[redacted-key]')
    .replace(/\bAKIA[0-9A-Z]{16}\b/g, '[redacted-key]')
  if (value instanceof Date) return value
  if (Array.isArray(value)) return value.map(scrubMemoryValue)
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, scrubMemoryValue(item)]))
  return value
}

function changedFieldNames(before, changes) {
  return Object.keys(changes).filter((key) => JSON.stringify(before?.[key] ?? null) !== JSON.stringify(changes[key] ?? null))
}

export async function updateAgentMemory({ userId, changes, source = 'user', summary, dataOrigin = 'user' }) {
  changes = scrubMemoryValue(changes)
  const before = await AgentMemory.findOne({ userId }).lean()
  const changedFields = changedFieldNames(before, changes)
  if (!changedFields.length) return before || AgentMemory.findOneAndUpdate({ userId }, { $setOnInsert: { userId, lastUpdatedAt: new Date() } }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true })
  const memory = await AgentMemory.findOneAndUpdate({ userId }, { $set: { ...changes, lastUpdatedAt: new Date() }, $setOnInsert: { userId } }, { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true })
  const safeSummary = scrubMemoryValue(summary || `${source === 'agent' ? 'Agent' : source === 'user' ? 'User' : 'Learning activity'} updated ${changedFields.join(', ')}.`)
  await AgentMemoryEvent.create({ userId, operation: before ? 'updated' : 'created', source, dataOrigin, changedFields, summary: safeSummary.slice(0, 300) })
  return memory
}

export async function captureFeedbackMemory(userId, feedback) {
  const [existing, latestClear] = await Promise.all([
    AgentMemory.findOne({ userId }).lean(),
    AgentMemoryEvent.findOne({ userId, operation: 'deleted' }).sort({ createdAt: -1 }).select('createdAt').lean(),
  ])
  const feedbackDate = feedback.createdAt || new Date()
  if (latestClear && new Date(feedbackDate) <= new Date(latestClear.createdAt)) return existing
  const sessionId = feedback.sessionId ? String(feedback.sessionId) : ''
  if (sessionId && existing?.previousFeedback?.some((item) => String(item.sessionId || '') === sessionId)) return existing
  const feedbackEntry = { ...(sessionId ? { sessionId } : {}), dataOrigin: feedback.dataOrigin || 'user', rating: feedback.rating, usefulness: feedback.usefulness, difficultTopics: feedback.difficultTopics || [], difficultyLevel: feedback.difficultyLevel, suggestion: String(feedback.suggestions || '').slice(0, 300), createdAt: feedbackDate }
  const previousFeedback = [...(existing?.previousFeedback || []), feedbackEntry].slice(-20)
  const weakTopics = [...(existing?.weakTopics || [])]
  for (const topic of feedback.difficultTopics || []) if (!weakTopics.some((saved) => saved.toLowerCase() === topic.toLowerCase())) weakTopics.push(topic)
  const observations = [...(existing?.observations || [])]
  for (const topic of feedback.difficultTopics || []) {
    if (!observations.some((item) => item.source === 'feedback' && item.topic.toLowerCase() === topic.toLowerCase() && new Date(item.createdAt) > new Date(Date.now() - 86400000))) observations.push({ topic, observation: `Feedback identified ${topic} as difficult.`, source: 'feedback', createdAt: new Date() })
  }
  return updateAgentMemory({ userId, changes: { previousFeedback, weakTopics: weakTopics.slice(-30), observations: observations.slice(-50) }, source: 'feedback', summary: 'Saved session feedback and refreshed learning focus topics.' })
}

export async function captureTaskCompletionMemory(userId, task) {
  const existing = await AgentMemory.findOne({ userId }).lean()
  if (task.status !== 'completed') {
    const completedTopics = (existing?.completedTopics || []).filter((topic) => topic.toLowerCase() !== task.topic.toLowerCase())
    if (completedTopics.length !== (existing?.completedTopics || []).length) return updateAgentMemory({ userId, changes: { completedTopics }, source: 'task', summary: `Reopened ${task.topic}; removed it from completed topics.` })
    return existing
  }
  const siblingTasks = await StudyTask.find({ userId, topic: task.topic }).select('status').lean()
  if (!siblingTasks.length || siblingTasks.some((item) => item.status !== 'completed')) return null
  const completedTopics = [...(existing?.completedTopics || [])]
  if (completedTopics.some((topic) => topic.toLowerCase() === task.topic.toLowerCase())) return existing
  completedTopics.push(task.topic)
  const observations = [...(existing?.observations || []), { topic: task.topic, observation: `All saved study tasks for ${task.topic} are complete.`, source: 'task', createdAt: new Date() }].slice(-50)
  return updateAgentMemory({ userId, changes: { completedTopics, observations }, source: 'task', summary: `Marked ${task.topic} as a completed topic after its tasks were finished.` })
}

export async function captureRecommendationMemory(userId, task) {
  if (!task) return null
  const existing = await AgentMemory.findOne({ userId }).lean()
  const latest = existing?.previousRecommendations?.at(-1)
  if (latest?.taskTitle === task.title && new Date(latest.createdAt) > new Date(Date.now() - 86400000)) return existing
  const previousRecommendations = [...(existing?.previousRecommendations || []), { taskTitle: task.title, topic: task.topic, reason: task.recommendationReason || '', createdAt: new Date() }].slice(-20)
  return updateAgentMemory({ userId, changes: { previousRecommendations }, source: 'agent', summary: `Stored recommendation: ${task.title}.` })
}

export async function clearAgentMemory(userId) {
  const existing = await AgentMemory.findOne({ userId }).lean()
  if (existing) {
    await AgentMemoryEvent.create({ userId, operation: 'deleted', source: 'user', changedFields: ['all'], summary: 'User cleared long-term learning memory.' })
    await AgentMemory.deleteOne({ userId })
  }
  return { deleted: Boolean(existing) }
}
