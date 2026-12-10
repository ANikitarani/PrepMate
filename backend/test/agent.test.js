import test from 'node:test'
import assert from 'node:assert/strict'
import { parseStructuredResponse } from '../services/agent/llmService.js'
import { chooseNextTask, toolDefinitions, validateToolInput } from '../services/agent/toolRegistry.js'
import { __agentTesting } from '../services/agent/agentOrchestrator.js'
import { scrubMemoryValue } from '../services/memoryService.js'
import { analyzeFeedback } from '../services/feedbackService.js'
import { redactAuditText } from '../services/safetyService.js'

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
