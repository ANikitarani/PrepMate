import mongoose from 'mongoose'
import AgentMemory from '../../models/AgentMemory.js'
import ChatSession from '../../models/ChatSession.js'
import Feedback from '../../models/Feedback.js'
import LearningPlan from '../../models/LearningPlan.js'
import StudyTask from '../../models/StudyTask.js'
import User from '../../models/User.js'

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

export const toolDefinitions = [
  { name: 'createLearningPlan', description: 'Create a new learning plan for the current demo profile.', permission: 'write:plans', input: '{title, description?, targetRole?, targetDate?}' },
  { name: 'addStudyTask', description: 'Add a study task to an existing or newly created learning plan.', permission: 'write:tasks', input: '{title, topic, planId?, description?, difficulty?, priority?, estimatedDuration?}' },
  { name: 'updateTaskStatus', description: 'Change a task to pending, in_progress, or completed.', permission: 'write:tasks', input: '{taskId, status}' },
  { name: 'getUserProgress', description: 'Read counts of the current profile tasks and plans.', permission: 'read:progress', input: '{}' },
  { name: 'retrieveUserMemory', description: 'Retrieve the current profile learning memory.', permission: 'read:memory', input: '{}' },
  { name: 'saveUserMemory', description: 'Save relevant learning goal, strengths, weak topics, or preferences.', permission: 'write:memory', input: '{learningGoal?, strongTopics?, weakTopics?, completedTopics?, learningPreferences?, preferredLearningStyle?}' },
  { name: 'recommendNextTask', description: 'Recommend the next pending task using weak topics, duration, and current progress.', permission: 'read:tasks', input: '{maxMinutes?}' },
  { name: 'recordFeedback', description: 'Save feedback for the current conversation session.', permission: 'write:feedback', input: '{rating, usefulness, difficultTopics?, difficultyLevel?, suggestions?}' },
  { name: 'getSessionHistory', description: 'Read recent sessions for the current profile.', permission: 'read:sessions', input: '{limit?}' },
  { name: 'generateProgressSummary', description: 'Summarize current plan and task progress from MongoDB records.', permission: 'read:progress', input: '{}' },
]

export function validateToolInput(name, input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Tool arguments must be a JSON object.')
  // Per-tool handlers below enforce every consumed field; reject any unrecognized fields at the boundary.
  const fieldSets = {
    createLearningPlan: ['title', 'description', 'targetRole', 'targetDate'],
    addStudyTask: ['title', 'topic', 'planId', 'description', 'difficulty', 'priority', 'estimatedDuration'],
    updateTaskStatus: ['taskId', 'status'], getUserProgress: [], retrieveUserMemory: [],
    saveUserMemory: ['learningGoal', 'strongTopics', 'weakTopics', 'completedTopics', 'learningPreferences', 'preferredLearningStyle'],
    recommendNextTask: ['maxMinutes'], recordFeedback: ['rating', 'usefulness', 'difficultTopics', 'difficultyLevel', 'suggestions'],
    getSessionHistory: ['limit'], generateProgressSummary: [],
  }
  if (!fieldSets[name]) throw new Error('Requested tool is not registered.')
  for (const key of Object.keys(input)) if (!fieldSets[name].includes(key)) throw new Error(`Unexpected tool argument: ${key}.`)
  switch (name) {
    case 'createLearningPlan': text(input.title, 'title', 160); if (input.description !== undefined) text(input.description, 'description', 1200, false); if (input.targetRole !== undefined) text(input.targetRole, 'targetRole', 120, false); if (input.targetDate !== undefined && Number.isNaN(new Date(text(input.targetDate, 'targetDate', 40)).getTime())) throw new Error('targetDate must be a valid date.'); break
    case 'addStudyTask': text(input.title, 'title', 180); text(input.topic, 'topic', 100); if (input.planId && input.planId !== '__created_plan__') idValue(input.planId, 'planId'); if (input.description !== undefined) text(input.description, 'description', 1200, false); if (input.difficulty !== undefined) enumValue(input.difficulty, 'difficulty', ['Easy', 'Medium', 'Hard']); if (input.priority !== undefined) enumValue(input.priority, 'priority', ['Low', 'Medium', 'High']); if (input.estimatedDuration !== undefined) boundedNumber(input.estimatedDuration, 'estimatedDuration', 5, 600); break
    case 'updateTaskStatus': idValue(input.taskId, 'taskId'); enumValue(input.status, 'status', ['pending', 'in_progress', 'completed']); break
    case 'saveUserMemory': if (!Object.keys(input).length) throw new Error('At least one memory field is required.'); if (input.learningGoal !== undefined) text(input.learningGoal, 'learningGoal', 500, false); for (const field of ['strongTopics', 'weakTopics', 'completedTopics', 'learningPreferences']) if (input[field] !== undefined) strings(input[field], field, 20, field === 'learningPreferences' ? 300 : 100); if (input.preferredLearningStyle !== undefined) enumValue(input.preferredLearningStyle, 'preferredLearningStyle', ['examples_first', 'visual', 'reading', 'practice_first', 'mixed']); break
    case 'recommendNextTask': if (input.maxMinutes !== undefined) boundedNumber(input.maxMinutes, 'maxMinutes', 5, 600); break
    case 'recordFeedback': boundedNumber(input.rating, 'rating', 1, 5); boundedNumber(input.usefulness, 'usefulness', 1, 5); if (input.difficultTopics !== undefined) strings(input.difficultTopics, 'difficultTopics', 20); if (input.difficultyLevel !== undefined) enumValue(input.difficultyLevel, 'difficultyLevel', ['too_easy', 'about_right', 'too_hard']); if (input.suggestions !== undefined) text(input.suggestions, 'suggestions', 1200, false); break
    case 'getSessionHistory': if (input.limit !== undefined) boundedNumber(input.limit, 'limit', 1, 20); break
    default: break
  }
  return input
}

export async function executeTool(name, rawInput, context) {
  validateToolInput(name, rawInput)
  const definition = toolDefinitions.find((tool) => tool.name === name)
  if (!definition?.permission || !await User.exists({ _id: context.userId, isDemo: true })) throw new Error('This profile is not authorized to execute the requested tool.')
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
      if (rawInput.preferredLearningStyle !== undefined) update.preferredLearningStyle = enumValue(rawInput.preferredLearningStyle, 'preferredLearningStyle', ['examples_first', 'visual', 'reading', 'practice_first', 'mixed'])
      if (!Object.keys(update).length) throw new Error('At least one memory field is required.')
      const memory = await AgentMemory.findOneAndUpdate({ userId }, { $set: update, $setOnInsert: { userId } }, { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true })
      return result(memory, 'Saved the relevant learning memory.')
    }
    case 'recommendNextTask': {
      const memory = await AgentMemory.findOne({ userId }).lean()
      const weak = new Set((memory?.weakTopics || []).map((topic) => topic.toLowerCase()))
      const maxMinutes = boundedNumber(rawInput.maxMinutes, 'maxMinutes', 5, 600, 600)
      const tasks = await StudyTask.find({ userId, status: { $in: ['pending', 'in_progress'] }, estimatedDuration: { $lte: maxMinutes } }).sort({ priority: -1, estimatedDuration: 1, createdAt: 1 }).lean()
      tasks.sort((a, b) => Number(weak.has(b.topic.toLowerCase())) - Number(weak.has(a.topic.toLowerCase())) || a.estimatedDuration - b.estimatedDuration)
      const task = tasks[0] || null
      return result(task, task ? `Recommended “${task.title}”${weak.has(task.topic.toLowerCase()) ? ` because ${task.topic} is a saved focus area` : ''}; it takes about ${task.estimatedDuration} minutes.` : 'There are no pending tasks within that time limit.')
    }
    case 'recordFeedback': {
      const rating = boundedNumber(rawInput.rating, 'rating', 1, 5)
      const usefulness = boundedNumber(rawInput.usefulness, 'usefulness', 1, 5)
      const session = await ChatSession.findOne({ _id: idValue(sessionId, 'sessionId'), userId })
      if (!session) throw new Error('Conversation session was not found.')
      const feedback = await Feedback.create({ userId, sessionId: session._id, rating, usefulness, difficultTopics: strings(rawInput.difficultTopics, 'difficultTopics', 20), ...(rawInput.difficultyLevel ? { difficultyLevel: enumValue(rawInput.difficultyLevel, 'difficultyLevel', ['too_easy', 'about_right', 'too_hard']) } : {}), suggestions: text(rawInput.suggestions ?? '', 'suggestions', 1200, false) })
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
