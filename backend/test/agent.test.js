import test from 'node:test'
import assert from 'node:assert/strict'
import { __llmTesting, parseStructuredResponse } from '../services/agent/llmService.js'
import { chooseNextTask, normalizeToolArguments, repairToolArguments, toolDefinitions, validateToolInput } from '../services/agent/toolRegistry.js'
import { __agentTesting } from '../services/agent/agentOrchestrator.js'
import { scrubMemoryValue } from '../services/memoryService.js'
import { analyzeFeedback } from '../services/feedbackService.js'
import { redactAuditText } from '../services/safetyService.js'
import { buildActivityTimeline, buildWeeklyActivity, calculateCompletion, toTopicAnalytics } from '../services/analyticsService.js'

test('parses Ollama structured output and rejects malformed data', () => {
  assert.deepEqual(parseStructuredResponse('```json\n{"assistantMessage":"Ready","toolCalls":[]}\n```'), { assistantMessage: 'Ready', toolCalls: [] })
  assert.throws(() => parseStructuredResponse('not json'), /JSON object/)
  assert.throws(() => parseStructuredResponse('[]'), /JSON object/)
})

test('tool registry validates allowlisted calls and rejects injected fields', () => {
  assert.equal(toolDefinitions.length, 10)
  assert.throws(() => validateToolInput('deleteAllData', {}), /not registered/)
  assert.throws(() => validateToolInput('getUserProgress', { userId: 'attacker' }), /Unexpected tool argument/)
  assert.throws(() => validateToolInput('updateTaskStatus', { taskId: 'bad', status: 'delete' }), /taskId|status/)
})

test('tool arguments accept objects and JSON strings but reject invalid shapes', () => {
  assert.deepEqual(normalizeToolArguments('getUserProgress', undefined), {})
  assert.deepEqual(normalizeToolArguments('getUserProgress', null), {})
  assert.deepEqual(normalizeToolArguments('createLearningPlan', '{"title":"Java plan"}'), { title: 'Java plan' })
  assert.deepEqual(normalizeToolArguments('createLearningPlan', { title: 'Java plan' }), { title: 'Java plan' })
  assert.throws(() => normalizeToolArguments('createLearningPlan', '{bad json'), /invalid JSON/)
  assert.throws(() => normalizeToolArguments('createLearningPlan', []), /JSON object/)
  assert.throws(() => normalizeToolArguments('createLearningPlan', null), /Missing required/)
  assert.throws(() => validateToolInput('createLearningPlan', '{}'), /title/)
  assert.deepEqual(repairToolArguments('createLearningPlan', {
    title: 'Java plan',
    currentSkillLevel: 'intermediate',
  }), { title: 'Java plan' })
  assert.throws(() => repairToolArguments('createLearningPlan', {
    title: 'Java plan',
    targetDate: 'not-a-date',
  }), /targetDate/)
})

test('extracts native Ollama tool calls', () => {
  assert.deepEqual(__llmTesting.extractToolCalls({
    tool_calls: [{ function: { name: 'getUserProgress', arguments: {} } }],
  }), [{ name: 'getUserProgress', arguments: {} }])
  assert.equal(toolDefinitions.every((tool) => tool.parameters?.type === 'object'), true)
})

test('deterministic fallback asks for a missing role, then creates personalized registered calls', () => {
  const context = { profile: { currentSkillLevel: 'intermediate', dailyStudyMinutes: 45 }, memory: { weakTopics: ['OOP'] } }
  const state = {}
  const first = __agentTesting.fallbackDecision('I want to prepare for placements.', context, state)
  assert.equal(first.clarification.field, 'targetRole')
  assert.equal(first.toolCalls.length, 0)
  const second = __agentTesting.fallbackDecision('Java developer', context, state)
  assert.equal(second.clarification, null)
  assert.equal(second.toolCalls[0].name, 'createLearningPlan')
  assert.equal(second.toolCalls[0].arguments.targetRole, 'Java developer')
  assert.ok(second.toolCalls.slice(1).every((call) => call.name === 'addStudyTask'))
  assert.ok(second.toolCalls.slice(1).every((call) => call.arguments.estimatedDuration <= 45))
})

test('clarification metadata accepts only known fields', () => {
  assert.deepEqual(__agentTesting.normalizeClarification({ field: 'skillLevel', question: 'What level are you at?' }), { field: 'skillLevel', question: 'What level are you at?' })
  assert.equal(__agentTesting.normalizeClarification({ field: 'executeCode', question: 'Run this?' }), null)
})

test('intent routing adds authenticated task and memory tools', () => {
  const context = {
    profile: { currentSkillLevel: 'intermediate', dailyStudyMinutes: 30 },
    tasks: [{ id: '507f1f77bcf86cd799439011', title: 'Practice Java OOP', topic: 'OOP', status: 'pending' }],
    activePlans: [{ _id: '507f191e810c19729de860ea', title: 'Java plan' }],
  }
  const completed = __agentTesting.augmentIntentToolCalls([], "I completed today's Java task.", context)
  assert.equal(completed[0].name, 'updateTaskStatus')
  assert.equal(completed[0].arguments.taskId, context.tasks[0].id)
  assert.equal(completed[0].arguments.status, 'completed')

  const weak = __agentTesting.augmentIntentToolCalls([], 'Update my preparation plan based on my SQL weakness.', context)
  assert.ok(weak.some((call) => call.name === 'saveUserMemory' && call.arguments.weakTopics.includes('SQL')))
  assert.ok(weak.some((call) => call.name === 'addStudyTask' && call.arguments.topic === 'SQL'))

  const malformedMemory = __agentTesting.augmentIntentToolCalls([
    { name: 'saveUserMemory', arguments: { profile: {}, weakTopics: ['SQL'] } },
  ], 'I am weak in SQL.', context)
  assert.deepEqual(malformedMemory[0].arguments, { weakTopics: ['SQL'] })

  const role = __agentTesting.augmentIntentToolCalls([], 'I am targeting Java Developer roles.', context)
  assert.deepEqual(role[0].arguments, { learningGoal: 'Java Developer' })
  const skill = __agentTesting.augmentIntentToolCalls([], 'My current Java level is intermediate.', context)
  assert.deepEqual(skill[0].arguments, { currentSkillLevel: 'intermediate' })
})

test('next-task ranking favors weak topics, avoids completed topics, and respects time', () => {
  const tasks = [
    { _id: '1', title: 'Review basics', topic: 'Java basics', status: 'pending', priority: 'High', estimatedDuration: 20 },
    { _id: '2', title: 'Practice OOP', topic: 'OOP', status: 'pending', priority: 'Medium', estimatedDuration: 35 },
    { _id: '3', title: 'Extra OOP practice', topic: 'OOP', status: 'pending', priority: 'High', estimatedDuration: 25 },
    { _id: '4', title: 'SQL joins', topic: 'SQL', status: 'completed', priority: 'High', estimatedDuration: 15 },
  ]
  const recommendation = chooseNextTask(tasks, { weakTopics: ['OOP'], completedTopics: ['Java basics'], maxMinutes: 30 })
  assert.equal(recommendation.task._id, '3')
  assert.match(recommendation.reason, /focus area/)
  assert.equal(chooseNextTask(tasks, { weakTopics: ['OOP'], maxMinutes: 10 }).task, null)
})

test('feedback analysis detects repeated difficult topics and explanation preference', () => {
  const analysis = analyzeFeedback([
    { rating: 2, usefulness: 2, difficultTopics: ['OOP'], difficultyLevel: 'too_hard', suggestions: 'More examples' },
    { rating: 4, usefulness: 4, difficultTopics: [' oop ', 'SQL'], difficultyLevel: 'too_hard' },
  ])
  assert.equal(analysis.feedbackCount, 2)
  assert.equal(analysis.difficultTopics.find((item) => item.topic.toLowerCase() === 'oop').count, 2)
  assert.equal(analysis.preferredDifficulty, 'too_hard')
  assert.ok(analysis.recommendations.some((item) => item.includes('smaller steps')))
})

test('next-task ranking adapts to repeated difficulty and too-hard feedback', () => {
  const tasks = [
    { _id: 'easy', title: 'OOP basics', topic: 'OOP', status: 'pending', priority: 'Medium', difficulty: 'Easy', estimatedDuration: 20 },
    { _id: 'hard', title: 'Advanced OOP', topic: 'OOP', status: 'pending', priority: 'High', difficulty: 'Hard', estimatedDuration: 20 },
    { _id: 'sql', title: 'SQL practice', topic: 'SQL', status: 'pending', priority: 'High', difficulty: 'Easy', estimatedDuration: 20 },
  ]
  const feedback = [
    { difficultTopics: ['OOP'], difficultyLevel: 'too_hard', usefulness: 2 },
    { difficultTopics: ['OOP'], difficultyLevel: 'too_hard', usefulness: 3 },
  ]
  const recommendation = chooseNextTask(tasks, { feedback })
  assert.equal(recommendation.task._id, 'easy')
  assert.match(recommendation.reason, /difficult across 2 feedback entries/i)
})

test('memory storage scrubs credential-like values', () => {
  const memory = scrubMemoryValue({ learningGoal: 'Prepare for backend roles', learningPreferences: ['apiKey=sk-123456789012345678901234'] })
  assert.equal(memory.learningGoal, 'Prepare for backend roles')
  assert.doesNotMatch(memory.learningPreferences[0], /sk-123456789012345678901234/)
})

test('audit summaries redact credential, email, and URL content', () => {
  const safe = redactAuditText('apiKey=sk-123456789012345678901234 contact person@example.com https://private.example/path')
  assert.doesNotMatch(safe, /sk-123456789012345678901234|person@example\.com|private\.example/)
  assert.match(safe, /redacted/)
})

test('analytics calculations use recorded task completion data and feedback topics', () => {
  const now = new Date('2026-12-10T12:00:00.000Z')
  const activity = buildWeeklyActivity([
    { status: 'completed', completedAt: new Date('2026-12-10T08:00:00.000Z'), estimatedDuration: 25 },
    { status: 'pending', completedAt: null, estimatedDuration: 30 },
    { status: 'completed', completedAt: new Date('2026-11-01T08:00:00.000Z'), estimatedDuration: 30 },
  ], now)
  assert.equal(activity.length, 7)
  assert.equal(activity.at(-1).completedTasks, 1)
  assert.equal(activity.at(-1).estimatedMinutes, 25)
  assert.equal(calculateCompletion(4, 3), 75)
  const topics = toTopicAnalytics([{ _id: { topic: 'OOP', status: 'completed', dataOrigin: 'user' }, count: 1 }, { _id: { topic: 'OOP', status: 'pending', dataOrigin: 'user' }, count: 1 }], [{ topic: 'OOP', count: 2 }])
  assert.equal(topics[0].completionPercent, 50)
  assert.equal(topics[0].focus, true)
})

test('activity timeline is chronological and carries source labels', () => {
  const timeline = buildActivityTimeline({
    sessions: [{ _id: 's1', sessionNumber: 1, title: 'Session 1', dataOrigin: 'synthetic_demo', createdAt: new Date('2026-12-01T00:00:00Z'), messages: [{ role: 'user', content: 'Review OOP', createdAt: new Date('2026-12-01T00:01:00Z') }] }],
    feedback: [{ _id: 'f1', sessionId: 's1', rating: 4, usefulness: 5, difficultTopics: ['OOP'], createdAt: new Date('2026-12-01T00:02:00Z'), dataOrigin: 'synthetic_demo' }],
    memoryEvents: [{ _id: 'm1', summary: 'Saved focus', createdAt: new Date('2026-12-02T00:00:00Z'), dataOrigin: 'user' }],
  })
  assert.equal(timeline[0].type, 'memory_update')
  assert.equal(timeline.at(-1).source, 'synthetic_demo')
  assert.ok(timeline.some((item) => item.type === 'user_request'))
  assert.ok(timeline.some((item) => item.type === 'session_feedback' && item.source === 'synthetic_demo'))
})
