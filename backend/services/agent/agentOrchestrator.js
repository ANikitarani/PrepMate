import mongoose from 'mongoose'
import ChatSession from '../../models/ChatSession.js'
import { buildAgentContext, toModelMessages } from './contextBuilder.js'
import { createStatusTrace, safeConversation } from './agentStateService.js'
import { checkOllama, requestFinalResponse } from './llmService.js'
import { planAgentRequest } from './plannerService.js'
import { executeTool, toolDefinitions, validateToolInput } from './toolRegistry.js'
import { recordAgentAction, recordSafetyEvent } from '../safetyService.js'

function normalizeClarification(value) {
  if (!value || typeof value !== 'object') return null
  const fields = ['targetRole', 'skillLevel', 'dailyStudyMinutes']
  if (!fields.includes(value.field) || typeof value.question !== 'string' || !value.question.trim()) return null
  return { field: value.field, question: value.question.trim().slice(0, 500) }
}

function detectRole(value = '') {
  const match = value.match(/\b(java|javascript|python|frontend|front[- ]end|backend|back[- ]end|full[- ]stack|data scientist|data analyst|machine learning|software engineer|devops|qa|product manager)\b(?:\s+(?:developer|engineer|role))?/i)
  return match ? match[0].trim().replace(/\s+/g, ' ') : ''
}

function fallbackDecision(message, context, state) {
  const lower = message.toLowerCase()
  const profile = context.profile || {}
  const memory = context.memory || {}
  const pending = state.pendingClarification
  if (pending === 'targetRole') state.targetRole = message.trim().slice(0, 120)
  if (pending === 'skillLevel') {
    const level = lower.match(/\b(beginner|novice|intermediate|advanced|expert)\b/)
    if (level) state.skillLevel = ({ novice: 'beginner', expert: 'advanced' })[level[0]] || level[0]
  }
  if (pending === 'dailyStudyMinutes') {
    const minutes = lower.match(/\b(\d{1,3})\s*(?:minutes?|mins?|min)\b/)
    if (minutes) state.dailyStudyMinutes = Number(minutes[1])
  }
  const isPlanIntent = /\b(prepare|preparation|placement|learning plan|study plan|roadmap|job interview)\b/.test(lower)
    || (Boolean(state.goal) && Boolean(pending))
  const inferredGoal = state.goal || (/\b(prepare|preparation|placement|learning plan|study plan|roadmap|job interview)\b/.test(lower) ? message.trim() : '')
  if (inferredGoal) state.goal = inferredGoal.slice(0, 500)

  if (isPlanIntent) {
    state.targetRole ||= detectRole(message) || detectRole(state.goal) || detectRole(memory.learningGoal) || detectRole(profile.learningGoal)
    state.skillLevel ||= profile.currentSkillLevel || ''
    state.dailyStudyMinutes ??= profile.dailyStudyMinutes || null
    if (!state.targetRole) {
      state.pendingClarification = 'targetRole'
      return { assistantMessage: 'Which role are you preparing for? For example, Java developer or frontend engineer.', clarification: { field: 'targetRole', question: 'Which role are you preparing for?' }, toolCalls: [] }
    }
    if (!state.skillLevel) {
      state.pendingClarification = 'skillLevel'
      return { assistantMessage: 'What is your current skill level for this role: beginner, intermediate, or advanced?', clarification: { field: 'skillLevel', question: 'What is your current skill level?' }, toolCalls: [] }
    }
    if (!state.dailyStudyMinutes) {
      state.pendingClarification = 'dailyStudyMinutes'
      return { assistantMessage: 'How many minutes can you study on a typical day?', clarification: { field: 'dailyStudyMinutes', question: 'How much time can you study daily?' }, toolCalls: [] }
    }
    state.pendingClarification = ''
    const role = state.targetRole
    const weakTopics = [...(memory.weakTopics || []), ...(context.feedback || []).flatMap((item) => item.difficultTopics || [])]
    const completed = new Set((memory.completedTopics || []).map((item) => item.toLowerCase()))
    const topicProgress = new Map()
    for (const task of context.tasks || []) {
      const key = String(task.topic).toLowerCase()
      const progress = topicProgress.get(key) || { total: 0, done: 0 }
      progress.total += 1
      if (task.status === 'completed') progress.done += 1
      topicProgress.set(key, progress)
    }
    for (const [topic, progress] of topicProgress) if (progress.total === progress.done) completed.add(topic)
    const catalog = /java/i.test(role)
      ? [['Java fundamentals practice', 'Java fundamentals', 25], ['Object-oriented design exercises', 'OOP', 25], ['Collections and problem solving', 'Collections', 30], ['Timed data structures practice', 'Data Structures', 35], ['SQL and DBMS interview review', 'Databases', 25], ['Mock interview practice', 'Interview practice', 30]]
      : [['Review role fundamentals', 'Fundamentals', 25], ['Practice weak technical topics', weakTopics[0] || 'Technical practice', 25], ['Solve a timed role-specific exercise', 'Technical practice', 30], ['Practice a role-focused interview', 'Interview practice', 25]]
    for (const weakTopic of [...new Set(weakTopics)].reverse()) {
      if (!catalog.some(([, topic]) => topic.toLowerCase() === weakTopic.toLowerCase())) catalog.unshift([`${weakTopic} focused practice`, weakTopic, 25])
    }
    const remaining = catalog.filter(([, topic]) => !completed.has(topic.toLowerCase()))
    const uniqueTopics = [...new Map(remaining.map((item) => [item[1].toLowerCase(), item])).values()]
    const selected = uniqueTopics.sort((a, b) => Number(weakTopics.some((topic) => topic.toLowerCase() === b[1].toLowerCase())) - Number(weakTopics.some((topic) => topic.toLowerCase() === a[1].toLowerCase()))).slice(0, 3)
    const stages = selected.length ? selected : [['Role-specific mock interview', 'Interview practice', 25]]
    const focused = [...new Set([...weakTopics, ...(memory.strongTopics || [])])].slice(0, 6)
    const tasks = stages.map(([title, topic, estimatedDuration]) => [title, topic, Math.max(5, Math.min(estimatedDuration, state.dailyStudyMinutes))])
    return { assistantMessage: '', clarification: null, toolCalls: [
      { name: 'createLearningPlan', arguments: { title: `${role} placement preparation`, targetRole: role, description: `${state.goal} Current level: ${state.skillLevel}. Daily study time: ${state.dailyStudyMinutes} minutes.${focused.length ? ` Focus and history considered: ${focused.join(', ')}.` : ''}` } },
      ...tasks.map(([title, topic, estimatedDuration]) => ({ name: 'addStudyTask', arguments: { title, topic, description: `Practice ${topic} with work sized for your ${state.skillLevel} level and ${state.dailyStudyMinutes}-minute daily study window.`, estimatedDuration, difficulty: state.skillLevel === 'beginner' ? 'Easy' : state.skillLevel === 'advanced' ? 'Hard' : 'Medium', priority: weakTopics.some((item) => item.toLowerCase() === topic.toLowerCase()) ? 'High' : 'Medium' } })),
    ] }
  }
  if (/\b(progress|how am i doing|status)\b/.test(lower)) return { assistantMessage: '', clarification: null, toolCalls: [{ name: 'generateProgressSummary', arguments: {} }] }
  if (/\b(next task|recommend|what should i study|what next)\b/.test(lower)) return { assistantMessage: '', clarification: null, toolCalls: [{ name: 'recommendNextTask', arguments: { maxMinutes: state.dailyStudyMinutes || profile.dailyStudyMinutes || 600 } }] }
  if (/\b(memory|remember|what do you know about me)\b/.test(lower)) return { assistantMessage: '', clarification: null, toolCalls: [{ name: 'retrieveUserMemory', arguments: {} }] }
  return { assistantMessage: 'Ollama is unavailable, so I have not generated an AI answer. You can still ask me to check your progress, recommend a next task, review saved memory, or build a placement plan.', clarification: null, toolCalls: [] }
}

function safeSummary(value) { return String(value || '').replace(/https?:\/\/\S+|\b\S+@\S+\b/g, '[redacted]').slice(0, 1000) }

async function logTool(userId, sessionId, name, args, status, summary) {
  await recordAgentAction({ userId, action: `${name}:${sessionId}:${new mongoose.Types.ObjectId()}`, toolName: name, inputSummary: `Validated fields: ${Object.keys(args || {}).join(', ') || 'none'}`, decisionSummary: `Selected ${name} from the registered tool list to address the current request.`, resultSummary: safeSummary(summary), status })
}

export async function runAgentMessage({ userId, sessionId, message }) {
  const session = await ChatSession.findOne({ _id: sessionId, userId, agentEnabled: true })
  if (!session) throw Object.assign(new Error('Conversation session was not found for this profile.'), { statusCode: 404 })
  session.messages.push({ role: 'user', content: message })
  session.title = session.title === 'New conversation' ? message.slice(0, 80) : session.title
  const state = session.agentState.toObject ? session.agentState.toObject() : { ...session.agentState }
  const trace = createStatusTrace()
  trace.push('Understanding request')
  trace.push('Retrieving memory')
  const context = await buildAgentContext(userId, session)
  trace.push('Planning tasks')
  const modelMessages = toModelMessages(context, { ...session.toObject(), messages: session.messages.slice(0, -1) }, message)
  const modelResult = await planAgentRequest({ messages: modelMessages, tools: toolDefinitions, deterministicPlanner: () => fallbackDecision(message, context, state) })
  const mode = modelResult.mode
  let decision = modelResult.decision

  decision = decision && typeof decision === 'object' ? decision : {}
  const clarification = normalizeClarification(decision.clarification)
  const calls = Array.isArray(decision.toolCalls) ? decision.toolCalls.slice(0, 5) : []
  if (clarification) state.pendingClarification = clarification.field
  else if (!decision.toolCalls?.length) state.pendingClarification ||= ''
  state.lastExecutionMode = mode
  session.agentState = state
  trace.push('Selecting tools', `${calls.length} registered tool call(s)`)

  const outcomes = []
  let createdPlanId = null
  for (const call of calls) {
    const name = typeof call?.name === 'string' ? call.name : ''
    const args = call?.arguments && typeof call.arguments === 'object' && !Array.isArray(call.arguments) ? { ...call.arguments } : null
    trace.push('Executing action', name || 'invalid tool request')
    try {
      if (!toolDefinitions.some((tool) => tool.name === name)) throw new Error('Requested tool is not registered.')
      if (!args) throw new Error('Tool arguments must be a JSON object.')
      // Tool identity and user scope are assigned by the server, never accepted from model arguments.
      if (name === 'addStudyTask' && !args.planId && createdPlanId) args.planId = createdPlanId
      validateToolInput(name, args)
      const toolContext = { userId, sessionId, createdPlanId }
      const executed = await executeTool(name, args, toolContext)
      createdPlanId = toolContext.createdPlanId || createdPlanId
      outcomes.push({ tool: name, success: true, summary: executed.summary })
      await logTool(userId, sessionId, name, args, 'completed', executed.summary)
      trace.push('Saving progress', executed.summary)
    } catch (error) {
      const summary = safeSummary(error.message || 'Tool execution failed.')
      outcomes.push({ tool: name || 'unknown', success: false, summary })
      await recordSafetyEvent({ userId, eventType: name ? 'tool_execution_rejected' : 'blocked_tool_call', description: `Rejected ${name || 'unknown'} tool request after server validation.` }).catch(() => {})
      if (name) await logTool(userId, sessionId, name, args || {}, 'failed', summary).catch(() => {})
    }
  }

  const successful = outcomes.filter((outcome) => outcome.success)
  let response = typeof decision.assistantMessage === 'string' ? decision.assistantMessage.trim().slice(0, 4000) : ''
  if (clarification) response = clarification.question
  else if (successful.length && mode === 'ollama') response = await requestFinalResponse(modelMessages.slice(-8), successful).then((value) => value || successful.map((item) => item.summary).join(' '))
  else if (successful.length) response = `Ollama is unavailable; this is a deterministic result based on your saved profile and records. ${successful.map((item) => item.summary).join(' ')}`
  else if (outcomes.some((outcome) => !outcome.success)) response = `I couldn't complete that action: ${outcomes.filter((item) => !item.success).map((item) => item.summary).join(' ')}`
  else if (!response) response = mode === 'ollama' ? 'I could not form a useful response from that request. Could you add a little more detail?' : 'Ollama is unavailable, so I have not generated an AI response.'

  session.messages.push({ role: 'assistant', content: response })
  session.agentState = state
  if (outcomes.some((item) => item.success)) session.status = 'active'
  await session.save()
  await logTool(userId, sessionId, 'agentOrchestrator', { mode }, 'completed', response)
  trace.push('Completed', mode === 'ollama' ? 'Ollama response' : 'Deterministic fallback')
  return { conversation: safeConversation(session), response, mode, model: modelResult.model || null, ollama: modelResult.available ? { available: true, model: modelResult.model } : { available: false, reason: modelResult.reason }, clarification, outcomes, statuses: trace.events }
}

export async function getAgentRuntimeStatus() {
  const ollama = await checkOllama()
  return { provider: ollama.available ? 'ollama' : 'deterministic-fallback', ollama }
}

export const __agentTesting = { fallbackDecision, normalizeClarification }
