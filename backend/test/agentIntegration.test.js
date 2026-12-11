import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import dotenv from 'dotenv'
import { fileURLToPath } from 'node:url'
import { connectDatabase, disconnectDatabase } from '../config/db.js'
import User from '../models/User.js'
import ChatSession from '../models/ChatSession.js'
import LearningPlan from '../models/LearningPlan.js'
import StudyTask from '../models/StudyTask.js'
import AgentMemory from '../models/AgentMemory.js'
import AgentMemoryEvent from '../models/AgentMemoryEvent.js'
import Feedback from '../models/Feedback.js'
import AgentActionLog from '../models/AgentActionLog.js'
import SafetyEvent from '../models/SafetyEvent.js'
import { executeTool, toolDefinitions } from '../services/agent/toolRegistry.js'

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true })

let databaseConnected = false
let user
let otherUser
let session
let plan
let task

before(async () => {
  databaseConnected = await connectDatabase()
  if (!databaseConnected) return
  user = await User.create({
    name: 'Agent Tool Integration',
    email: `agent-tools-${Date.now()}@example.test`,
    passwordHash: 'test-only',
    isDemo: false,
    currentSkillLevel: 'intermediate',
  })
  otherUser = await User.create({
    name: 'Other Agent Tool Integration',
    email: `agent-tools-other-${Date.now()}@example.test`,
    passwordHash: 'test-only',
    isDemo: false,
  })
  session = await ChatSession.create({
    userId: user._id,
    sessionNumber: 1,
    title: 'Agent tool integration',
    agentEnabled: true,
  })
})

after(async () => {
  if (databaseConnected && user) {
    const filter = { userId: user._id }
    await Promise.all([
      ChatSession.deleteMany(filter),
      LearningPlan.deleteMany(filter),
      StudyTask.deleteMany(filter),
      AgentMemory.deleteMany(filter),
      AgentMemoryEvent.deleteMany(filter),
      Feedback.deleteMany(filter),
      AgentActionLog.deleteMany(filter),
      SafetyEvent.deleteMany(filter),
      User.deleteMany({ _id: { $in: [user._id, otherUser._id] } }),
    ])
  }
  await disconnectDatabase()
})

test('every registered tool executes with authenticated user scope', async (t) => {
  if (!databaseConnected) {
    t.diagnostic('MongoDB is unavailable; agent tool integration checks were skipped.')
    return
  }

  const context = { userId: String(user._id), sessionId: String(session._id) }
  const names = toolDefinitions.map((tool) => tool.name)
  assert.deepEqual(names.sort(), [
    'addStudyTask',
    'createLearningPlan',
    'generateProgressSummary',
    'getSessionHistory',
    'getUserProgress',
    'recommendNextTask',
    'recordFeedback',
    'retrieveUserMemory',
    'saveUserMemory',
    'updateTaskStatus',
  ].sort())

  const createdPlan = await executeTool('createLearningPlan', {
    title: 'Agent integration plan',
    targetRole: 'Java Developer',
  }, context)
  plan = createdPlan.data
  assert.equal(createdPlan.data.userId.toString(), String(user._id))

  const createdTask = await executeTool('addStudyTask', {
    title: 'Practice Java OOP',
    topic: 'OOP',
    planId: String(plan._id),
    estimatedDuration: 30,
  }, context)
  task = createdTask.data
  assert.equal(createdTask.data.userId.toString(), String(user._id))

  const memory = await executeTool('saveUserMemory', {
    learningGoal: 'Java Developer',
    currentSkillLevel: 'intermediate',
    weakTopics: ['SQL'],
  }, context)
  assert.equal(memory.data.userId.toString(), String(user._id))

  const retrievedMemory = await executeTool('retrieveUserMemory', {}, context)
  assert.equal(retrievedMemory.data.userId.toString(), String(user._id))

  const progress = await executeTool('getUserProgress', {}, context)
  assert.equal(progress.data.totalTasks, 1)
  const summaryBeforeCompletion = await executeTool('generateProgressSummary', {}, context)
  assert.equal(summaryBeforeCompletion.data.totalTasks, 1)

  const recommendation = await executeTool('recommendNextTask', { maxMinutes: 30 }, context)
  assert.equal(recommendation.data._id.toString(), String(task._id))

  const status = await executeTool('updateTaskStatus', {
    taskId: String(task._id),
    status: 'completed',
  }, context)
  assert.equal(status.data.status, 'completed')

  const feedback = await executeTool('recordFeedback', {
    rating: 4,
    usefulness: 5,
    difficultTopics: ['SQL'],
    difficultyLevel: 'too_hard',
  }, context)
  assert.equal(feedback.data.userId.toString(), String(user._id))

  const history = await executeTool('getSessionHistory', { limit: 5 }, context)
  assert.equal(history.data[0]._id.toString(), String(session._id))

  const summary = await executeTool('generateProgressSummary', {}, context)
  assert.equal(summary.data.completedTasks, 1)

  await assert.rejects(
    executeTool('updateTaskStatus', {
      taskId: String(task._id),
      status: 'completed',
    }, { userId: String(otherUser._id), sessionId: String(session._id) }),
    /not found/,
  )
  await assert.rejects(
    executeTool('createLearningPlan', { title: '' }, context),
    /title/,
  )
})
