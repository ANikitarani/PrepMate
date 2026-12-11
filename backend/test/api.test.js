import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../server.js'
import { connectDatabase, disconnectDatabase, getDatabaseStatus } from '../config/db.js'
import User from '../models/User.js'
import LearningPlan from '../models/LearningPlan.js'
import StudyTask from '../models/StudyTask.js'
import AgentMemory from '../models/AgentMemory.js'
import AgentMemoryEvent from '../models/AgentMemoryEvent.js'
import ChatSession from '../models/ChatSession.js'
import Feedback from '../models/Feedback.js'
import AgentActionLog from '../models/AgentActionLog.js'
import SafetyEvent from '../models/SafetyEvent.js'

let server
let baseUrl
let databaseConnected = false
const createdUserIds = []

before(async () => {
  databaseConnected = await connectDatabase()
  server = createApp().listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}/api`
})

after(async () => {
  if (createdUserIds.length) {
    const filter = { userId: { $in: createdUserIds } }
    await Promise.all([
      LearningPlan.deleteMany(filter), StudyTask.deleteMany(filter), AgentMemory.deleteMany(filter), AgentMemoryEvent.deleteMany(filter),
      ChatSession.deleteMany(filter), Feedback.deleteMany(filter), AgentActionLog.deleteMany(filter), SafetyEvent.deleteMany(filter),
    ])
    await User.deleteMany({ _id: { $in: createdUserIds } })
  }
  if (server) await new Promise((resolve) => server.close(resolve))
  await disconnectDatabase()
})

async function request(path, { method = 'GET', body, scopeId } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(scopeId ? { 'X-Demo-User-Id': scopeId } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  return { status: response.status, body: await response.json() }
}

test.skip('legacy demo initialization and profile scoping (replaced by authentication tests)', async (t) => {
  const health = await request('/health')
  assert.equal(health.status, 200)
  assert.equal(health.body.backend.status, 'running')
  assert.equal(health.body.application, 'PrepMate AI')
  assert.equal(health.body.database.connected, databaseConnected)
  const info = await request('/')
  assert.equal(info.body.dataMode, 'demo-only')

  if (!databaseConnected) {
    t.diagnostic('MongoDB is unavailable; database-backed API checks were skipped.')
    return
  }

  const seeded = await request('/demo/initialize', { method: 'POST', body: {} })
  assert.equal(seeded.status, 200)
  assert.equal(seeded.body.mode, 'demo')
  assert.equal(seeded.body.data.tasks.length, 6)
  const repeatedSeed = await request('/demo/initialize', { method: 'POST', body: {} })
  assert.equal(String(repeatedSeed.body.data.user._id), String(seeded.body.data.user._id))
  assert.equal(repeatedSeed.body.data.tasks.length, 6)
  const seededScope = String(seeded.body.data.user._id)
  const scenario = await request('/demo/adaptive-scenario', { method: 'POST', scopeId: seededScope, body: { userId: seededScope } })
  assert.equal(scenario.status, 200)
  assert.equal(scenario.body.data.sessions.length, 5)
  assert.ok(scenario.body.data.sessions.every((item) => item.dataOrigin === 'synthetic_demo'))
  assert.ok((await request(`/feedback/${seededScope}/analysis`, { scopeId: seededScope })).body.data.feedbackCount >= 5)
  const seededLogs = await request(`/agent-logs/${seededScope}`, { scopeId: seededScope })
  const seededSafety = await request(`/safety-events/${seededScope}`, { scopeId: seededScope })
  assert.ok(seededLogs.body.data.length >= 1)
  assert.ok(seededSafety.body.data.length >= 1)
  const seededAnalytics = await request(`/analytics/${seededScope}?days=30`, { scopeId: seededScope })
  assert.equal(seededAnalytics.status, 200)
  assert.equal(seededAnalytics.body.data.overview.totalTasks, 6)
  assert.equal(seededAnalytics.body.data.provenance.includesSyntheticData, true)
  assert.equal((await request(`/analytics/${seededScope}?days=14`, { scopeId: seededScope })).status, 400)

  const invalidUser = await request('/users', { method: 'POST', body: { name: 'A', email: 'bad' } })
  assert.equal(invalidUser.status, 400)
  const firstUser = await request('/users', {
    method: 'POST', body: { name: 'API Test User', email: `module3-${Date.now()}@example.test`, learningGoal: 'Synthetic API integration test' },
  })
  assert.equal(firstUser.status, 201)
  const userId = String(firstUser.body.data._id)
  createdUserIds.push(userId)
  const badObjectId = await request('/users/not-an-object-id', { scopeId: userId })
  assert.equal(badObjectId.status, 400)
  const user = await request(`/users/${userId}`, { scopeId: userId })
  assert.equal(user.body.data.name, 'API Test User')
  const updatedUser = await request(`/users/${userId}`, { method: 'PUT', body: { name: 'Updated API Test User', dailyStudyGoal: 60 }, scopeId: userId })
  assert.equal(updatedUser.body.data.dailyStudyGoal, 60)

  const secondUser = await request('/users', { method: 'POST', body: { name: 'Second Demo User', email: `module3-second-${Date.now()}@example.test` } })
  const secondUserId = String(secondUser.body.data._id)
  createdUserIds.push(secondUserId)
  assert.equal((await request(`/analytics/${secondUserId}`, { scopeId: userId })).status, 403)
  assert.equal((await request(`/memory/${secondUserId}/history`, { scopeId: userId })).status, 403)
  assert.equal((await request(`/memory/${secondUserId}/search?q=Persisted`, { scopeId: secondUserId })).body.data.length, 0)

  const invalidPlan = await request('/plans', { method: 'POST', scopeId: userId, body: { userId, title: '', targetDate: 'not-a-date' } })
  assert.equal(invalidPlan.status, 400)
  const planResponse = await request('/plans', { method: 'POST', scopeId: userId, body: { userId, title: 'Integration Test Plan', targetRole: 'Developer', status: 'active' } })
  assert.equal(planResponse.status, 201)
  const planId = String(planResponse.body.data._id)
  assert.equal((await request(`/plans/${secondUserId}`, { scopeId: userId })).status, 403)
  assert.equal((await request(`/plans/${planId}`, { method: 'PUT', scopeId: secondUserId, body: { title: 'Cross profile edit' } })).status, 404)
  const plans = await request(`/plans/${userId}`, { scopeId: userId })
  assert.equal(plans.body.data.length, 1)
  await request(`/plans/${planId}`, { method: 'PUT', scopeId: userId, body: { title: 'Updated Integration Plan', status: 'paused' } }).then((result) => assert.equal(result.body.data.status, 'paused'))

  const invalidTask = await request('/tasks', { method: 'POST', scopeId: userId, body: { userId, learningPlanId: planId, title: 'Missing topic' } })
  assert.equal(invalidTask.status, 400)
  const taskResponse = await request('/tasks', { method: 'POST', scopeId: userId, body: { userId, learningPlanId: planId, title: 'Complete API task', topic: 'Testing', difficulty: 'Easy', estimatedDuration: 20 } })
  assert.equal(taskResponse.status, 201)
  const taskId = String(taskResponse.body.data._id)
  const completion = await request(`/tasks/${taskId}/complete`, { method: 'PATCH', scopeId: userId })
  assert.equal(completion.body.data.status, 'completed')
  assert.ok(completion.body.data.completedAt)
  const pending = await request(`/tasks/${taskId}`, { method: 'PUT', scopeId: userId, body: { status: 'pending' } })
  assert.equal(pending.body.data.completedAt, null)
  const secondTask = await request('/tasks', { method: 'POST', scopeId: userId, body: { userId, learningPlanId: planId, title: 'Cascade test task', topic: 'Testing' } })
  const tasks = await request(`/tasks/${userId}`, { scopeId: userId })
  assert.equal(tasks.body.data.length, 2)
  const taskAnalytics = await request(`/analytics/${userId}?days=30`, { scopeId: userId })
  assert.equal(taskAnalytics.body.data.overview.totalTasks, 2)
  assert.equal(taskAnalytics.body.data.overview.completedTasks, 0)
  assert.equal((await request(`/tasks/${taskId}`, { method: 'DELETE', scopeId: userId })).status, 400)
  assert.equal((await request(`/tasks/${taskId}`, { method: 'DELETE', scopeId: userId, body: { confirmation: 'DELETE_STUDY_TASK' } })).status, 200)

  const memory = await request(`/memory/${userId}`, { scopeId: userId })
  assert.equal(memory.status, 200)
  const updatedMemory = await request(`/memory/${userId}`, { method: 'PUT', scopeId: userId, body: { learningGoal: 'Persisted test goal', strongTopics: ['Testing'], weakTopics: ['OOP'], preferredLearningStyle: 'practice_first' } })
  assert.equal(updatedMemory.body.data.learningGoal, 'Persisted test goal')
  assert.ok((await request(`/memory/${userId}/history`, { scopeId: userId })).body.data.length >= 1)
  assert.equal((await request(`/memory/${userId}/summary`, { scopeId: userId })).body.data.learningGoal, 'Persisted test goal')

  const sessionResponse = await request('/sessions', { method: 'POST', scopeId: userId, body: { userId, title: 'Test session', topicsCovered: ['Testing'], messages: [{ role: 'user', content: 'A synthetic test prompt' }] } })
  assert.equal(sessionResponse.status, 201)
  const sessionId = String(sessionResponse.body.data._id)
  const sessionList = await request(`/sessions/${userId}`, { scopeId: userId })
  assert.equal(sessionList.body.data.length, 1)
  assert.equal((await request(`/sessions/details/${sessionId}`, { scopeId: userId })).body.data.title, 'Test session')
  assert.equal((await request(`/sessions/${sessionId}`, { method: 'PUT', scopeId: userId, body: { status: 'completed' } })).body.data.status, 'completed')

  const invalidFeedback = await request('/feedback', { method: 'POST', scopeId: userId, body: { userId, sessionId, rating: 8, usefulness: 4 } })
  assert.equal(invalidFeedback.status, 400)
  const feedback = await request('/feedback', { method: 'POST', scopeId: userId, body: { userId, sessionId, rating: 5, usefulness: 4, difficultTopics: ['Testing'], suggestions: 'Synthetic feedback.' } })
  assert.equal(feedback.status, 201)
  const feedbackAnalytics = await request(`/feedback/${userId}/analysis`, { scopeId: userId })
  assert.equal(feedbackAnalytics.body.data.feedbackCount, 1)
  assert.equal((await request(`/feedback/${userId}`, { scopeId: userId })).body.data.length, 1)
  const feedbackMemory = await request(`/memory/${userId}`, { scopeId: userId })
  assert.equal(feedbackMemory.body.data.previousFeedback.length, 1)
  assert.ok(feedbackMemory.body.data.weakTopics.includes('Testing'))
  assert.ok((await request(`/memory/${userId}/history`, { scopeId: userId })).body.data.length >= 1)
  assert.ok((await request(`/memory/${userId}/search?q=Testing`, { scopeId: userId })).body.data.length >= 1)
  assert.ok((await request(`/agent-logs/${userId}`, { scopeId: userId })).body.data.some((item) => item.action === 'deleteStudyTask'))
  assert.ok((await request(`/safety-events/${userId}`, { scopeId: userId })).body.data.length >= 1)
  assert.equal((await request('/demo/reset', { method: 'POST', body: { confirmation: 'wrong' } })).status, 400)

  assert.equal((await request(`/plans/${planId}`, { method: 'DELETE', scopeId: userId })).status, 400)
  assert.equal((await request(`/plans/${planId}`, { method: 'DELETE', scopeId: userId, body: { confirmation: 'DELETE_LEARNING_PLAN' } })).status, 200)
  const afterCascade = await request(`/tasks/${userId}`, { scopeId: userId })
  assert.equal(afterCascade.body.data.some((task) => String(task._id) === String(secondTask.body.data._id)), false)

  const originalOllamaModel = process.env.OLLAMA_MODEL
  process.env.OLLAMA_MODEL = ''
  try {
    const runtime = await request('/agent/status', { scopeId: userId })
    assert.equal(runtime.status, 200)
    assert.equal(runtime.body.data.provider, 'deterministic-fallback')
    const conversation = await request('/agent/sessions', { method: 'POST', scopeId: userId, body: { userId } })
    assert.equal(conversation.status, 201)
    const sessionId = String(conversation.body.data._id)
    const clarification = await request(`/agent/sessions/${sessionId}/messages`, { method: 'POST', scopeId: userId, body: { message: 'I want to prepare for placements.' } })
    assert.equal(clarification.status, 200)
    assert.equal(clarification.body.data.clarification.field, 'targetRole')
    assert.equal(clarification.body.data.outcomes.length, 0)
    const planned = await request(`/agent/sessions/${sessionId}/messages`, { method: 'POST', scopeId: userId, body: { message: 'Java developer' } })
    assert.equal(planned.status, 200)
    assert.equal(planned.body.data.mode, 'deterministic')
    assert.equal(planned.body.data.outcomes.filter((outcome) => outcome.success).length, 4)
    assert.equal((await request(`/sessions/details/${sessionId}`, { scopeId: userId })).body.data.messages.length, 4)
    assert.equal((await request(`/plans/${userId}`, { scopeId: userId })).body.data.some((plan) => plan.title === 'Java developer placement preparation'), true)
    const generatedTasks = (await request(`/tasks/${userId}`, { scopeId: userId })).body.data
    assert.equal(generatedTasks.length, 3)
    const next = await request('/agent/recommendations/next?maxMinutes=30', { scopeId: userId })
    assert.equal(next.body.data.task.topic, 'OOP')
    assert.match(next.body.data.explanation, /focus area|saved learning memory/i)
    const recommendedTaskId = String(next.body.data.task._id)
    assert.equal((await request(`/tasks/${recommendedTaskId}/complete`, { method: 'PATCH', scopeId: userId })).body.data.status, 'completed')
    const nextAfterCompletion = await request('/agent/recommendations/next?maxMinutes=30', { scopeId: userId })
    assert.notEqual(String(nextAfterCompletion.body.data.task._id), recommendedTaskId)
    assert.equal((await request(`/agent-logs/${userId}`, { scopeId: userId })).body.data.length, 13)
    const finalAnalytics = await request(`/analytics/${userId}?days=30`, { scopeId: userId })
    assert.equal(finalAnalytics.body.data.overview.completionPercent, 33)
    assert.ok(finalAnalytics.body.data.activityTimeline.some((item) => item.type === 'agent_action'))
    assert.equal((await request(`/memory/${userId}`, { method: 'DELETE', scopeId: userId, body: { confirmation: 'wrong' } })).status, 400)
    assert.equal((await request(`/memory/${userId}`, { method: 'DELETE', scopeId: userId, body: { confirmation: 'CLEAR_AGENT_MEMORY' } })).status, 200)
    assert.equal((await request(`/memory/${userId}`, { scopeId: userId })).body.data, null)
    assert.equal((await request(`/memory/${userId}/history`, { scopeId: userId })).body.data[0].operation, 'deleted')
  } finally {
    if (originalOllamaModel === undefined) delete process.env.OLLAMA_MODEL
    else process.env.OLLAMA_MODEL = originalOllamaModel
  }
})
