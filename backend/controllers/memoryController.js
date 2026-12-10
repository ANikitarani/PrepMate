import AgentMemory from '../models/AgentMemory.js'
import AgentMemoryEvent from '../models/AgentMemoryEvent.js'
import User from '../models/User.js'
import ChatSession from '../models/ChatSession.js'
import Feedback from '../models/Feedback.js'
import StudyTask from '../models/StudyTask.js'
import ApiError from '../utils/ApiError.js'
import asyncHandler from '../utils/asyncHandler.js'
import pick from '../utils/pick.js'
import { requireDemoUser, sendData } from '../services/resourceService.js'
import { clearAgentMemory, updateAgentMemory, userEditableMemoryFields } from '../services/memoryService.js'
import { recordAgentAction, recordSafetyEvent } from '../services/safetyService.js'

const searchFields = ['learningGoal', 'currentSkillLevel', 'strongTopics', 'weakTopics', 'preferredLearningStyle', 'completedTopics', 'learningPreferences', 'previousFeedback', 'previousRecommendations', 'observations']

export const getMemory = asyncHandler(async (req, res) => {
  const user = await requireDemoUser(req.params.userId, req.demoUserId)
  const memory = await AgentMemory.findOne({ userId: req.params.userId }).lean()
  if (memory && !memory.currentSkillLevel) memory.currentSkillLevel = user.currentSkillLevel
  return sendData(res, memory)
})

export const updateMemory = asyncHandler(async (req, res) => {
  const user = await requireDemoUser(req.params.userId, req.demoUserId)
  const changes = pick(req.body, userEditableMemoryFields)
  if (changes.observations) changes.observations = changes.observations.map((item) => ({ topic: String(item.topic || '').trim(), observation: item.observation.trim(), source: 'user', createdAt: new Date() }))
  if (!Object.keys(changes).length) throw new ApiError(400, 'Provide at least one memory field to update.')
  const memory = await updateAgentMemory({ userId: req.params.userId, changes, source: 'user', summary: 'User updated learning memory from Memory Center.' })
  if (changes.currentSkillLevel) {
    user.currentSkillLevel = memory.currentSkillLevel
  }
  if (changes.learningGoal !== undefined) user.learningGoal = memory.learningGoal
  if (changes.currentSkillLevel || changes.learningGoal !== undefined) await user.save()
  return sendData(res, memory)
})

export const getMemoryHistory = asyncHandler(async (req, res) => {
  await requireDemoUser(req.params.userId, req.demoUserId)
  const limit = Math.min(Math.max(Number(req.query.limit) || 30, 1), 100)
  const events = await AgentMemoryEvent.find({ userId: req.params.userId }).sort({ createdAt: -1 }).limit(limit).lean()
  return sendData(res, events)
})

export const summarizeLearningHistory = asyncHandler(async (req, res) => {
  const user = await requireDemoUser(req.params.userId, req.demoUserId)
  const [memory, feedback, sessions, totalTasks, completedTasks] = await Promise.all([
    AgentMemory.findOne({ userId: req.params.userId }).lean(),
    Feedback.find({ userId: req.params.userId }).sort({ createdAt: -1 }).limit(10).select('rating difficultTopics difficultyLevel suggestions createdAt').lean(),
    ChatSession.find({ userId: req.params.userId, agentEnabled: true }).sort({ updatedAt: -1 }).limit(10).select('sessionNumber title topicsCovered tasksCompleted updatedAt').lean(),
    StudyTask.countDocuments({ userId: req.params.userId }),
    StudyTask.countDocuments({ userId: req.params.userId, status: 'completed' }),
  ])
  return sendData(res, {
    learningGoal: memory?.learningGoal || user.learningGoal || '',
    currentSkillLevel: memory?.currentSkillLevel || user.currentSkillLevel,
    strongTopics: memory?.strongTopics || [], weakTopics: memory?.weakTopics || [], completedTopics: memory?.completedTopics || [],
    learningPreferences: memory?.learningPreferences || [], observations: memory?.observations || [],
    recentFeedback: feedback,
    recentSessions: sessions,
    tasks: { total: totalTasks, completed: completedTasks, pending: totalTasks - completedTasks },
  })
})

export const searchMemory = asyncHandler(async (req, res) => {
  await requireDemoUser(req.params.userId, req.demoUserId)
  const query = String(req.query.q || '').trim().slice(0, 100)
  if (!query) throw new ApiError(400, 'A search query is required.')
  const memory = await AgentMemory.findOne({ userId: req.params.userId }).lean()
  const expression = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
  const matches = []
  for (const field of searchFields) {
    const value = memory?.[field]
    if (value === undefined || value === null) continue
    if (Array.isArray(value)) value.forEach((item, index) => { if (expression.test(JSON.stringify(item))) matches.push({ field, index, value: item }) })
    else if (expression.test(String(value))) matches.push({ field, value })
  }
  return sendData(res, matches)
})

export const deleteMemory = asyncHandler(async (req, res) => {
  const user = await requireDemoUser(req.params.userId, req.demoUserId)
  if (req.body?.confirmation !== 'CLEAR_AGENT_MEMORY') {
    await recordSafetyEvent({ userId: req.demoUserId, eventType: 'confirmation_required', description: 'Clearing long-term memory requires explicit server-checked confirmation.' })
    throw new ApiError(400, 'Confirm with CLEAR_AGENT_MEMORY to clear this profile memory.')
  }
  const result = await clearAgentMemory(req.params.userId)
  user.learningGoal = ''
  await user.save()
  await recordAgentAction({ userId: req.demoUserId, action: 'clearAgentMemory', toolName: 'clearAgentMemory', inputSummary: 'Explicit confirmation supplied.', decisionSummary: 'User confirmed clearing long-term learning memory.', resultSummary: 'Long-term memory cleared; session history remains.', status: 'completed' })
  return sendData(res, result)
})
