import test from 'node:test'
import assert from 'node:assert/strict'
import { parseStructuredResponse } from '../services/agent/llmService.js'
import { toolDefinitions, validateToolInput } from '../services/agent/toolRegistry.js'
import { __agentTesting } from '../services/agent/agentOrchestrator.js'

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
