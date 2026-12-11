import mongoose from 'mongoose'
import AgentMemory from '../../models/AgentMemory.js'
import ChatSession from '../../models/ChatSession.js'
import Feedback from '../../models/Feedback.js'
import LearningPlan from '../../models/LearningPlan.js'
import StudyTask from '../../models/StudyTask.js'
import User from '../../models/User.js'
import { captureFeedbackMemory, captureRecommendationMemory, captureTaskCompletionMemory, updateAgentMemory } from '../memoryService.js'
import { analyzeFeedback, feedbackDifficultyScore, feedbackPriority } from '../feedbackService.js'
import { authorizeToolExecution } from '../safetyService.js'

const text = (value, name, max = 500, required = true) => {
  if (typeof value !== 'string' || (required && !value.trim()) || value.length > max) throw new Error(`${name} must be ${required ? 'a non-empty ' : 'a '}string up to ${max} characters.`)
  return value.trim()
}
const enumValue = (value, name, values) => {
  if (!values.includes(value)) throw new Error(`${name} must be one of: ${values.join(', ')}.`)
  return value
}
const idValue = (value, name) => {
  if (!mongoose.isValidObjectId(value)) throw new Error(`${name} must be a valid record ID.`)
  return String(value)
}
const boundedNumber = (value, name, min, max, fallback) => {
  if (value === undefined && fallback !== undefined) return fallback
  const number = Number(value)
  if (!Number.isFinite(number) || number < min || number > max) throw new Error(`${name} must be between ${min} and ${max}.`)
  return number
}
const strings = (value, name, maxItems = 20, maxLength = 100) => {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.length > maxItems) throw new Error(`${name} must be an array of at most ${maxItems} strings.`)
  return [...new Set(value.map((item) => text(item, name, maxLength)))].slice(0, maxItems)
}
const result = (data, summary) => ({ data, summary })

export function chooseNextTask(allTasks, { weakTopics = [], completedTopics = [], maxMinutes = 600, feedback = [] } = {}) {
  const feedbackAnalysis = analyzeFeedback(feedback)
  const weak = new Set(weakTopics.map((topic) => String(topic).toLowerCase()))
  const completed = new Set(completedTopics.map((topic) => String(topic).toLowerCase()))
  const countsByTopic = new Map()
  for (const item of allTasks) {
    const key = String(item.topic).toLowerCase()
    const counts = countsByTopic.get(key) || { total: 0, completed: 0 }
    counts.total += 1
    if (item.status === 'completed') counts.completed += 1
    countsByTopic.set(key, counts)
  }
  for (const [topic, counts] of countsByTopic) if (counts.total && counts.total === counts.completed) completed.add(topic)
  const pending = allTasks.filter((item) => ['pending', 'in_progress'].includes(item.status) && item.estimatedDuration <= maxMinutes)
  const unfinishedTopics = pending.filter((item) => !completed.has(String(item.topic).toLowerCase()))
  const candidates = unfinishedTopics.length ? unfinishedTopics : pending
  const priority = { High: 3, Medium: 2, Low: 1 }
  candidates.sort((a, b) => Number(weak.has(String(b.topic).toLowerCase())) - Number(weak.has(String(a.topic).toLowerCase())) || feedbackPriority(b.topic, feedbackAnalysis) - feedbackPriority(a.topic, feedbackAnalysis) || Number(completed.has(String(a.topic).toLowerCase())) - Number(completed.has(String(b.topic).toLowerCase())) || feedbackDifficultyScore(b.difficulty, feedbackAnalysis) - feedbackDifficultyScore(a.difficulty, feedbackAnalysis) || priority[b.priority] - priority[a.priority] || a.estimatedDuration - b.estimatedDuration || new Date(a.createdAt || 0) - new Date(b.createdAt || 0))
  const task = candidates[0] || null
  let reason = 'It is an unfinished task that fits your available study time.'
  if (task && feedbackPriority(task.topic, feedbackAnalysis) > 1) reason = `${task.topic} has been difficult across ${feedbackPriority(task.topic, feedbackAnalysis)} feedback entries, so it is prioritized for more practice.`
  else if (task && weak.has(String(task.topic).toLowerCase())) reason = `${task.topic} is listed as a focus area in your saved learning memory or feedback.`
  else if (task && feedbackAnalysis.preferredDifficulty === 'too_easy' && task.difficulty === 'Hard') reason = 'You said recent sessions felt too easy, so a harder task is prioritized.'
  else if (task && feedbackAnalysis.preferredDifficulty === 'too_hard' && task.difficulty === 'Easy') reason = 'You said recent sessions felt too difficult, so a smaller, easier task is prioritized.'
  else if (task && unfinishedTopics.length) reason = 'This topic is still unfinished; topics marked complete were deprioritized.'
  else if (task && completed.size) reason = 'This task is still pending and fits your available study time.'
  else if (task) reason = 'It is a high-priority unfinished task that fits your available study time.'
  return { task, reason }
}

export const toolDefinitions = [
  { name: 'createLearningPlan', description: 'Create a new learning plan for the authenticated profile.', permission: 'write:plans', input: '{title, description?, targetRole?, targetDate?}' },
  { name: 'addStudyTask', description: 'Add a study task to an existing or newly created learning plan.', permission: 'write:tasks', input: '{title, topic, planId?, description?, difficulty?, priority?, estimatedDuration?}' },
  { name: 'updateTaskStatus', description: 'Change a task to pending, in_progress, or completed.', permission: 'write:tasks', input: '{taskId, status}' },
  { name: 'getUserProgress', description: 'Read counts of the current profile tasks and plans.', permission: 'read:progress', input: '{}' },
  { name: 'retrieveUserMemory', description: 'Retrieve the current profile learning memory.', permission: 'read:memory', input: '{}' },
  { name: 'saveUserMemory', description: 'Save relevant learning goal, skill, strengths, weak topics, completed topics, observations, or preferences.', permission: 'write:memory', input: '{learningGoal?, currentSkillLevel?, strongTopics?, weakTopics?, completedTopics?, learningPreferences?, preferredLearningStyle?, observations?}' },
  { name: 'recommendNextTask', description: 'Recommend the next pending task using weak topics, duration, and current progress.', permission: 'read:tasks', input: '{maxMinutes?}' },
  { name: 'recordFeedback', description: 'Save feedback for the current conversation session.', permission: 'write:feedback', input: '{rating, usefulness, difficultTopics?, difficultyLevel?, suggestions?}' },
  { name: 'getSessionHistory', description: 'Read recent sessions for the current profile.', permission: 'read:sessions', input: '{limit?}' },
  { name: 'generateProgressSummary', description: 'Summarize current plan and task progress from MongoDB records.', permission: 'read:progress', input: '{}' },
]

export const toolInputSchemas = {
  createLearningPlan: {
    type: 'object',
    properties: {
      title: { type: 'string', minLength: 2, maxLength: 160 },
      description: { type: 'string', maxLength: 1200 },
      targetRole: { type: 'string', maxLength: 120 },
      targetDate: { type: 'string', format: 'date-time' },
    },
    required: ['title'],
    additionalProperties: false,
  },
  addStudyTask: {
    type: 'object',
    properties: {
      title: { type: 'string', minLength: 2, maxLength: 180 },
      topic: { type: 'string', minLength: 1, maxLength: 100 },
      planId: { type: 'string' },
      description: { type: 'string', maxLength: 1200 },
      difficulty: { type: 'string', enum: ['Easy', 'Medium', 'Hard'] },
      priority: { type: 'string', enum: ['Low', 'Medium', 'High'] },
      estimatedDuration: { type: 'integer', minimum: 5, maximum: 600 },
    },
    required: ['title', 'topic'],
    additionalProperties: false,
  },
  updateTaskStatus: {
    type: 'object',
    properties: {
      taskId: { type: 'string' },
      status: { type: 'string', enum: ['pending', 'in_progress', 'completed'] },
    },
    required: ['taskId', 'status'],
    additionalProperties: false,
  },
  getUserProgress: { type: 'object', properties: {}, required: [], additionalProperties: false },
  retrieveUserMemory: { type: 'object', properties: {}, required: [], additionalProperties: false },
  saveUserMemory: {
    type: 'object',
    properties: {
      learningGoal: { type: 'string', maxLength: 500 },
      currentSkillLevel: { type: 'string', enum: ['beginner', 'intermediate', 'advanced'] },
      strongTopics: { type: 'array', items: { type: 'string', maxLength: 100 }, maxItems: 20 },
      weakTopics: { type: 'array', items: { type: 'string', maxLength: 100 }, maxItems: 20 },
      completedTopics: { type: 'array', items: { type: 'string', maxLength: 100 }, maxItems: 20 },
      learningPreferences: { type: 'array', items: { type: 'string', maxLength: 300 }, maxItems: 20 },
      preferredLearningStyle: { type: 'string', enum: ['examples_first', 'visual', 'reading', 'practice_first', 'mixed'] },
      observations: {
        type: 'array',
        maxItems: 20,
        items: {
          type: 'object',
          properties: {
            topic: { type: 'string', maxLength: 100 },
            observation: { type: 'string', minLength: 1, maxLength: 500 },
          },
          required: ['observation'],
          additionalProperties: false,
        },
      },
    },
    required: [],
    additionalProperties: false,
  },
  recommendNextTask: {
    type: 'object',
    properties: { maxMinutes: { type: 'integer', minimum: 5, maximum: 600 } },
    required: [],
    additionalProperties: false,
  },
  recordFeedback: {
    type: 'object',
    properties: {
      rating: { type: 'integer', minimum: 1, maximum: 5 },
      usefulness: { type: 'integer', minimum: 1, maximum: 5 },
      difficultTopics: { type: 'array', items: { type: 'string', maxLength: 100 }, maxItems: 20 },
      difficultyLevel: { type: 'string', enum: ['too_easy', 'about_right', 'too_hard'] },
      suggestions: { type: 'string', maxLength: 1200 },
    },
    required: ['rating', 'usefulness'],
    additionalProperties: false,
  },
  getSessionHistory: {
    type: 'object',
    properties: { limit: { type: 'integer', minimum: 1, maximum: 20 } },
    required: [],
    additionalProperties: false,
  },
  generateProgressSummary: { type: 'object', properties: {}, required: [], additionalProperties: false },
}

for (const tool of toolDefinitions) tool.parameters = toolInputSchemas[tool.name]

export function normalizeToolArguments(name, rawInput) {
  if (!toolInputSchemas[name]) throw new Error('Requested tool is not registered.')
  const schema = toolInputSchemas[name]
  if (rawInput === undefined || rawInput === null || rawInput === '') {
    if (schema.required.length) throw new Error(`Missing required tool arguments: ${schema.required.join(', ')}.`)
    return {}
  }
  if (typeof rawInput === 'string') {
    let parsed
    try { parsed = JSON.parse(rawInput) } catch { throw new Error('Tool arguments contain invalid JSON.') }
    return normalizeToolArguments(name, parsed)
  }
  if (!rawInput || typeof rawInput !== 'object' || Array.isArray(rawInput)) {
    throw new Error('Tool arguments must be a JSON object.')
  }
  return { ...rawInput }
}

export function validateToolInput(name, rawInput = {}) {
  const input = normalizeToolArguments(name, rawInput)
  // Per-tool handlers below enforce every consumed field; reject any unrecognized fields at the boundary.
  const fieldSets = {
    createLearningPlan: ['title', 'description', 'targetRole', 'targetDate'],
    addStudyTask: ['title', 'topic', 'planId', 'description', 'difficulty', 'priority', 'estimatedDuration'],
    updateTaskStatus: ['taskId', 'status'], getUserProgress: [], retrieveUserMemory: [],
    saveUserMemory: ['learningGoal', 'currentSkillLevel', 'strongTopics', 'weakTopics', 'completedTopics', 'learningPreferences', 'preferredLearningStyle', 'observations'],
    recommendNextTask: ['maxMinutes'], recordFeedback: ['rating', 'usefulness', 'difficultTopics', 'difficultyLevel', 'suggestions'],
    getSessionHistory: ['limit'], generateProgressSummary: [],
  }
  if (!fieldSets[name]) throw new Error('Requested tool is not registered.')
  for (const key of Object.keys(input)) if (!fieldSets[name].includes(key)) throw new Error(`Unexpected tool argument: ${key}.`)
  switch (name) {
    case 'createLearningPlan': text(input.title, 'title', 160); if (input.description !== undefined) text(input.description, 'description', 1200, false); if (input.targetRole !== undefined) text(input.targetRole, 'targetRole', 120, false); if (input.targetDate !== undefined && Number.isNaN(new Date(text(input.targetDate, 'targetDate', 40)).getTime())) throw new Error('targetDate must be a valid date.'); break
    case 'addStudyTask': text(input.title, 'title', 180); text(input.topic, 'topic', 100); if (input.planId && input.planId !== '__created_plan__') idValue(input.planId, 'planId'); if (input.description !== undefined) text(input.description, 'description', 1200, false); if (input.difficulty !== undefined) enumValue(input.difficulty, 'difficulty', ['Easy', 'Medium', 'Hard']); if (input.priority !== undefined) enumValue(input.priority, 'priority', ['Low', 'Medium', 'High']); if (input.estimatedDuration !== undefined) boundedNumber(input.estimatedDuration, 'estimatedDuration', 5, 600); break
    case 'updateTaskStatus': idValue(input.taskId, 'taskId'); enumValue(input.status, 'status', ['pending', 'in_progress', 'completed']); break
    case 'saveUserMemory': if (!Object.keys(input).length) throw new Error('At least one memory field is required.'); if (input.learningGoal !== undefined) text(input.learningGoal, 'learningGoal', 500, false); if (input.currentSkillLevel !== undefined) enumValue(input.currentSkillLevel, 'currentSkillLevel', ['beginner', 'intermediate', 'advanced']); for (const field of ['strongTopics', 'weakTopics', 'completedTopics', 'learningPreferences']) if (input[field] !== undefined) strings(input[field], field, 20, field === 'learningPreferences' ? 300 : 100); if (input.observations !== undefined && (!Array.isArray(input.observations) || input.observations.length > 20 || input.observations.some((item) => !item || typeof item !== 'object' || Array.isArray(item) || Object.keys(item).some((key) => !['topic', 'observation'].includes(key))))) throw new Error('observations must be a list of topic and observation objects.'); if (input.observations) for (const item of input.observations) { if (item.topic !== undefined) text(item.topic, 'observation topic', 100, false); text(item.observation, 'observation', 500) } if (input.preferredLearningStyle !== undefined) enumValue(input.preferredLearningStyle, 'preferredLearningStyle', ['examples_first', 'visual', 'reading', 'practice_first', 'mixed']); break
    case 'recommendNextTask': if (input.maxMinutes !== undefined) boundedNumber(input.maxMinutes, 'maxMinutes', 5, 600); break
    case 'recordFeedback': boundedNumber(input.rating, 'rating', 1, 5); boundedNumber(input.usefulness, 'usefulness', 1, 5); if (input.difficultTopics !== undefined) strings(input.difficultTopics, 'difficultTopics', 20); if (input.difficultyLevel !== undefined) enumValue(input.difficultyLevel, 'difficultyLevel', ['too_easy', 'about_right', 'too_hard']); if (input.suggestions !== undefined) text(input.suggestions, 'suggestions', 1200, false); break
    case 'getSessionHistory': if (input.limit !== undefined) boundedNumber(input.limit, 'limit', 1, 20); break
    default: break
  }
  return input
}

export function repairToolArguments(name, rawInput) {
  const input = normalizeToolArguments(name, rawInput)
  const schema = toolInputSchemas[name]
  const repaired = {}
  for (const [key, value] of Object.entries(input)) {
    if (schema.properties[key]) repaired[key] = value
  }
  return validateToolInput(name, repaired)
}

export async function executeTool(name, rawInput, context) {
  const input = validateToolInput(name, rawInput)
  rawInput = input
  const definition = toolDefinitions.find((tool) => tool.name === name)
  await authorizeToolExecution({ userId: context.userId, definition })
  const { userId, sessionId } = context
  switch (name) {
    case 'createLearningPlan': {
      const title = text(rawInput.title, 'title', 160)
      const targetDate = rawInput.targetDate ? new Date(text(rawInput.targetDate, 'targetDate', 40)) : null
      if (targetDate && Number.isNaN(targetDate.getTime())) throw new Error('targetDate must be a valid date.')
      const plan = await LearningPlan.create({ userId, title, description: text(rawInput.description ?? '', 'description', 1200, false), targetRole: text(rawInput.targetRole ?? '', 'targetRole', 120, false), ...(targetDate ? { targetDate } : {}) })
      context.createdPlanId = String(plan._id)
      return result(plan, `Created learning plan “${plan.title}”.`)
    }
    case 'addStudyTask': {
      let planId = rawInput.planId
      if (!planId || planId === '__created_plan__') planId = context.createdPlanId
      let plan = planId ? await LearningPlan.findOne({ _id: idValue(planId, 'planId'), userId }) : null
      if (!plan) plan = await LearningPlan.findOne({ userId, status: 'active' }).sort({ createdAt: -1 })
      if (!plan) throw new Error('Create or select a learning plan before adding tasks.')
      const task = await StudyTask.create({ userId, learningPlanId: plan._id, title: text(rawInput.title, 'title', 180), topic: text(rawInput.topic, 'topic', 100), description: text(rawInput.description ?? '', 'description', 1200, false), difficulty: rawInput.difficulty === undefined ? 'Medium' : enumValue(rawInput.difficulty, 'difficulty', ['Easy', 'Medium', 'Hard']), priority: rawInput.priority === undefined ? 'Medium' : enumValue(rawInput.priority, 'priority', ['Low', 'Medium', 'High']), estimatedDuration: boundedNumber(rawInput.estimatedDuration, 'estimatedDuration', 5, 600, 30) })
      return result(task, `Added “${task.title}” to ${plan.title}.`)
    }
    case 'updateTaskStatus': {
      const task = await StudyTask.findOne({ _id: idValue(rawInput.taskId, 'taskId'), userId })
      if (!task) throw new Error('Task was not found for this profile.')
      task.status = enumValue(rawInput.status, 'status', ['pending', 'in_progress', 'completed'])
      task.completedAt = task.status === 'completed' ? (task.completedAt || new Date()) : null
      await task.save()
      await captureTaskCompletionMemory(userId, task)
      return result(task, `Updated “${task.title}” to ${task.status}.`)
    }
    case 'getUserProgress':
    case 'generateProgressSummary': {
      const [total, completed, plans] = await Promise.all([StudyTask.countDocuments({ userId }), StudyTask.countDocuments({ userId, status: 'completed' }), LearningPlan.find({ userId }).select('title status').lean()])
      const data = { totalTasks: total, completedTasks: completed, pendingTasks: total - completed, completionPercent: total ? Math.round(completed * 100 / total) : 0, plans }
      return result(data, `${completed} of ${total} tasks are complete (${data.completionPercent}%).`)
    }
    case 'retrieveUserMemory': {
      const memory = await AgentMemory.findOne({ userId }).lean()
      return result(memory, memory ? 'Retrieved the current learning memory.' : 'No learning memory has been saved yet.')
    }
    case 'saveUserMemory': {
      const update = {}
      if (rawInput.learningGoal !== undefined) update.learningGoal = text(rawInput.learningGoal, 'learningGoal', 500, false)
      for (const field of ['strongTopics', 'weakTopics', 'completedTopics', 'learningPreferences']) if (rawInput[field] !== undefined) update[field] = strings(rawInput[field], field, 20, field === 'learningPreferences' ? 300 : 100)
      if (rawInput.currentSkillLevel !== undefined) update.currentSkillLevel = enumValue(rawInput.currentSkillLevel, 'currentSkillLevel', ['beginner', 'intermediate', 'advanced'])
      if (rawInput.observations !== undefined) update.observations = rawInput.observations.map((item) => ({ topic: text(item.topic ?? '', 'observation topic', 100, false), observation: text(item.observation, 'observation', 500), source: 'agent', createdAt: new Date() })).slice(-50)
      if (rawInput.preferredLearningStyle !== undefined) update.preferredLearningStyle = enumValue(rawInput.preferredLearningStyle, 'preferredLearningStyle', ['examples_first', 'visual', 'reading', 'practice_first', 'mixed'])
      if (!Object.keys(update).length) throw new Error('At least one memory field is required.')
      const memory = await updateAgentMemory({ userId, changes: update, source: 'agent', summary: 'Agent saved learning profile details.' })
      const profileUpdate = Object.fromEntries(['learningGoal', 'currentSkillLevel'].filter((field) => update[field] !== undefined).map((field) => [field, memory[field]]))
      if (Object.keys(profileUpdate).length)       await User.updateOne({ _id: userId, isDemo: { $ne: true } }, { $set: profileUpdate })
      return result(memory, 'Saved the relevant learning memory.')
    }
    case 'recommendNextTask': {
      const memory = await AgentMemory.findOne({ userId }).lean()
      const weak = new Set([...(memory?.weakTopics || []), ...(memory?.previousFeedback || []).flatMap((item) => item.difficultTopics || [])].map((topic) => topic.toLowerCase()))
      const completedTopics = new Set((memory?.completedTopics || []).map((topic) => topic.toLowerCase()))
      const maxMinutes = boundedNumber(rawInput.maxMinutes, 'maxMinutes', 5, 600, 600)
      const [allTasks, feedback] = await Promise.all([StudyTask.find({ userId }).lean(), Feedback.find({ userId }).sort({ createdAt: -1 }).limit(20).lean()])
      const { task, reason } = chooseNextTask(allTasks, { weakTopics: [...weak], completedTopics: [...completedTopics], maxMinutes, feedback })
      if (task && context.rememberRecommendation !== false) await captureRecommendationMemory(userId, { ...task, recommendationReason: reason })
      return result(task ? { ...task, recommendationReason: reason } : null, task ? `Recommended “${task.title}”. ${reason} Estimated time: ${task.estimatedDuration} minutes.` : 'There are no pending tasks within that time limit.')
    }
    case 'recordFeedback': {
      const rating = boundedNumber(rawInput.rating, 'rating', 1, 5)
      const usefulness = boundedNumber(rawInput.usefulness, 'usefulness', 1, 5)
      const session = await ChatSession.findOne({ _id: idValue(sessionId, 'sessionId'), userId })
      if (!session) throw new Error('Conversation session was not found.')
      const feedback = await Feedback.create({ userId, sessionId: session._id, rating, usefulness, difficultTopics: strings(rawInput.difficultTopics, 'difficultTopics', 20), ...(rawInput.difficultyLevel ? { difficultyLevel: enumValue(rawInput.difficultyLevel, 'difficultyLevel', ['too_easy', 'about_right', 'too_hard']) } : {}), suggestions: text(rawInput.suggestions ?? '', 'suggestions', 1200, false) })
      await captureFeedbackMemory(userId, feedback)
      return result(feedback, 'Recorded feedback for this session.')
    }
    case 'getSessionHistory': {
      const limit = Math.round(boundedNumber(rawInput.limit, 'limit', 1, 20, 5))
      const sessions = await ChatSession.find({ userId }).sort({ sessionNumber: -1 }).limit(limit).select('sessionNumber title topicsCovered tasksCompleted status createdAt messages').lean()
      return result(sessions, `Retrieved ${sessions.length} recent sessions.`)
    }
    default: throw new Error('Requested tool is not registered.')
  }
}
