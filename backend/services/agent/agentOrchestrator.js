import mongoose from 'mongoose'
import ChatSession from '../../models/ChatSession.js'
import { buildAgentContext, toModelMessages } from './contextBuilder.js'
import { createStatusTrace, safeConversation } from './agentStateService.js'
import { checkOllama, requestFinalResponse } from './llmService.js'
import { planAgentRequest } from './plannerService.js'
import { executeTool, normalizeToolArguments, repairToolArguments, toolDefinitions, validateToolInput } from './toolRegistry.js'
import { logAgentEvent } from './agentLogger.js'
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

function weakTopicFromMessage(message) {
  const weakIn = message.match(/\b(?:weak|struggling|difficulty)\s+(?:in|at|with)\s+([a-z0-9+#.-]+(?:\s+[a-z0-9+#.-]+){0,2})/i)
  const weakness = message.match(/\b([a-z0-9+#.-]+)\s+weakness\b/i)
  return (weakIn?.[1] || weakness?.[1] || '').trim().replace(/[.!?,;:]+$/, '').slice(0, 100)
}

function profileUpdatesFromMessage(message) {
  const target = message.match(/\b(?:targeting|target)\s+(.+?)\s+roles?\b/i)
  const skill = message.match(/\b(?:current\s+[a-z0-9+#.-]+\s+level\s+is|I\s+am)\s+(beginner|intermediate|advanced)\b/i)
  return {
    ...(target ? { learningGoal: target[1].trim().slice(0, 500) } : {}),
    ...(skill ? { currentSkillLevel: skill[1].toLowerCase() } : {}),
  }
}

function completionTaskFromContext(message, context) {
  if (!/\b(?:completed|finished|done)\b/i.test(message)) return null
  const pending = (context.tasks || []).filter((task) => ['pending', 'in_progress'].includes(task.status))
  const lower = message.toLowerCase()
  const matches = pending.filter((task) => {
    const title = String(task.title || '').toLowerCase()
    const topic = String(task.topic || '').toLowerCase()
    return (topic && lower.includes(topic)) || (title && lower.includes(title))
  })
  if (matches.length === 1) return matches[0]
  if (pending.length === 1 && /\btoday(?:'s)?\s+(?:java\s+)?task\b/i.test(message)) return pending[0]
  return null
}

function augmentIntentToolCalls(calls, message, context) {
  const next = calls.map((call) => ({ ...call, arguments: call?.arguments }))
  const weakTopic = weakTopicFromMessage(message)
  const profileUpdates = profileUpdatesFromMessage(message)
  if (weakTopic || Object.keys(profileUpdates).length) {
    const memoryCall = next.find((call) => call.name === 'saveUserMemory')
    let args = {}
    if (memoryCall) {
      try { args = validateToolInput('saveUserMemory', memoryCall.arguments) } catch { args = {} }
    }
    if (weakTopic) args.weakTopics = [...new Set([...(args.weakTopics || []), weakTopic])]
    Object.assign(args, profileUpdates)
    if (memoryCall) memoryCall.arguments = args
    else next.push({ name: 'saveUserMemory', arguments: args })
  }

  const completionTask = completionTaskFromContext(message, context)
  if (completionTask) {
    const statusCall = next.find((call) => call.name === 'updateTaskStatus')
    if (statusCall) {
      let args = {}
      try { args = validateToolInput('updateTaskStatus', statusCall.arguments) } catch { args = {} }
      statusCall.arguments = { ...args, taskId: completionTask.id, status: 'completed' }
    }
    else next.push({ name: 'updateTaskStatus', arguments: { taskId: completionTask.id, status: 'completed' } })
  }

  if (weakTopic && /\b(?:update|adjust|revise|change)\b.*\b(?:plan|preparation)\b/i.test(message)) {
    const activePlan = context.activePlans?.[0]
    if (activePlan?._id && !next.some((call) => call.name === 'addStudyTask' && call.arguments?.topic === weakTopic)) {
      next.push({
        name: 'addStudyTask',
        arguments: {
          planId: String(activePlan._id),
          title: `Practice ${weakTopic}`,
          topic: weakTopic,
          difficulty: context.profile?.currentSkillLevel === 'beginner' ? 'Easy' : context.profile?.currentSkillLevel === 'advanced' ? 'Hard' : 'Medium',
          estimatedDuration: context.profile?.dailyStudyMinutes || 30,
          priority: 'High',
        },
      })
    }
  }
  return next.slice(0, 5)
}

async function logTool(userId, sessionId, name, args, status, summary) {
  await recordAgentAction({ userId, action: `${name}:${sessionId}:${new mongoose.Types.ObjectId()}`, toolName: name, inputSummary: `Validated fields: ${Object.keys(args || {}).join(', ') || 'none'}`, decisionSummary: `Selected ${name} from the registered tool list to address the current request.`, resultSummary: safeSummary(summary), status })
}

export async function runAgentMessage({ userId, sessionId, message }) {
  logAgentEvent('agent.incoming_message', { sessionId, messageLength: message.length })
  const session = await ChatSession.findOne({ _id: sessionId, userId, agentEnabled: true })
  if (!session) throw Object.assign(new Error('Conversation session was not found for this profile.'), { statusCode: 404 })
  session.messages.push({ role: 'user', content: message })
  session.title = session.title === 'New conversation' ? message.slice(0, 80) : session.title
  const state = session.agentState.toObject ? session.agentState.toObject() : { ...session.agentState }
  const trace = createStatusTrace()
  trace.push('Understanding request')
  trace.push('Retrieving memory')
  const context = await buildAgentContext(userId, session)
  await recordAgentAction({ userId, action: `retrieveAgentContext:${sessionId}:${new mongoose.Types.ObjectId()}`, toolName: 'retrieveUserMemory', inputSummary: 'Loaded current profile memory, recent session context, plans, tasks, and feedback.', decisionSummary: 'Retrieved profile-scoped context before planning the user request.', resultSummary: 'Context retrieval completed.', status: 'completed' }).catch(() => {})
  trace.push('Planning tasks')
  const modelMessages = toModelMessages(context, { ...session.toObject(), messages: session.messages.slice(0, -1) }, message)
  const modelResult = await planAgentRequest({ messages: modelMessages, tools: toolDefinitions, deterministicPlanner: () => fallbackDecision(message, context, state) })
  const mode = modelResult.mode
  let decision = modelResult.decision
  logAgentEvent('agent.ollama_response', {
    sessionId,
    model: modelResult.model || null,
    mode,
    responseLength: typeof modelResult.rawResponse?.content === 'string' ? modelResult.rawResponse.content.length : 0,
    toolCallCount: Array.isArray(modelResult.rawResponse?.tool_calls) ? modelResult.rawResponse.tool_calls.length : 0,
  })

  decision = decision && typeof decision === 'object' ? decision : {}
  const clarification = normalizeClarification(decision.clarification)
  const calls = augmentIntentToolCalls(Array.isArray(decision.toolCalls) ? decision.toolCalls : [], message, context)
  if (clarification) state.pendingClarification = clarification.field
  else if (!decision.toolCalls?.length) state.pendingClarification ||= ''
  state.lastExecutionMode = mode
  session.agentState = state
  trace.push('Selecting tools', `${calls.length} registered tool call(s)`)
  logAgentEvent('agent.tool_selection', { sessionId, model: modelResult.model || null, tools: calls.map((call) => call?.name || 'unknown') })

  const outcomes = []
  const executedCalls = []
  let createdPlanId = null
  for (const call of calls) {
    const name = typeof call?.name === 'string' ? call.name : ''
    let args = null
    trace.push('Executing action', name || 'invalid tool request')
    try {
      if (!toolDefinitions.some((tool) => tool.name === name)) throw new Error('Requested tool is not registered.')
      args = normalizeToolArguments(name, call?.arguments)
      logAgentEvent('agent.tool_arguments', {
        sessionId,
        tool: name,
        fields: Object.keys(args),
        argumentTypes: Object.fromEntries(Object.entries(args).map(([key, value]) => [key, Array.isArray(value) ? 'array' : typeof value])),
      })
      // Tool identity and user scope are assigned by the server, never accepted from model arguments.
      if (name === 'addStudyTask' && !args.planId && createdPlanId) args.planId = createdPlanId
      try {
        args = validateToolInput(name, args)
      } catch (validationError) {
        const repaired = repairToolArguments(name, args)
        const removedFields = Object.keys(args).filter((key) => !toolDefinitions.find((tool) => tool.name === name)?.parameters.properties[key])
        if (!removedFields.length) throw validationError
        args = repaired
        logAgentEvent('agent.argument_repair', { sessionId, tool: name, removedFields })
      }
      logAgentEvent('agent.argument_validation', { sessionId, tool: name, valid: true })
      const toolContext = { userId, sessionId, createdPlanId }
      logAgentEvent('agent.tool_execution_start', { sessionId, tool: name })
      const executed = await executeTool(name, args, toolContext)
      createdPlanId = toolContext.createdPlanId || createdPlanId
      outcomes.push({ tool: name, success: true, summary: executed.summary })
      executedCalls.push({ name, arguments: args })
      logAgentEvent('agent.tool_execution_result', { sessionId, tool: name, success: true, resultLength: executed.summary.length })
      await logTool(userId, sessionId, name, args, 'completed', executed.summary)
      trace.push('Saving progress', executed.summary)
    } catch (error) {
      const summary = safeSummary(error.message || 'Tool execution failed.')
      outcomes.push({ tool: name || 'unknown', success: false, summary })
      executedCalls.push({ name: name || 'unknown', arguments: args || {} })
      logAgentEvent('agent.tool_execution_result', { sessionId, tool: name || 'unknown', success: false, error: summary })
      await recordSafetyEvent({ userId, eventType: name ? 'tool_execution_rejected' : 'blocked_tool_call', description: `Rejected ${name || 'unknown'} tool request after server validation.` }).catch(() => {})
      if (name) await logTool(userId, sessionId, name, args || {}, 'failed', summary).catch(() => {})
    }
  }

  const successful = outcomes.filter((outcome) => outcome.success)
  let response = typeof decision.assistantMessage === 'string' ? decision.assistantMessage.trim().slice(0, 4000) : ''
  if (clarification) response = clarification.question
  else if (outcomes.length && mode === 'ollama') response = await requestFinalResponse(modelMessages, executedCalls, outcomes).then((value) => value || outcomes.map((item) => item.summary).join(' '))
  else if (successful.length) response = `Ollama is unavailable; this is a deterministic result based on your saved profile and records. ${successful.map((item) => item.summary).join(' ')}`
  else if (outcomes.some((outcome) => !outcome.success)) response = `I couldn't complete that action: ${outcomes.filter((item) => !item.success).map((item) => item.summary).join(' ')}`
  else if (!response) response = mode === 'ollama' ? 'I could not form a useful response from that request. Could you add a little more detail?' : 'Ollama is unavailable, so I have not generated an AI response.'

  session.messages.push({ role: 'assistant', content: response })
  session.agentState = state
  if (outcomes.some((item) => item.success)) session.status = 'active'
  await session.save()
  await logTool(userId, sessionId, 'agentOrchestrator', { mode }, 'completed', response)
  logAgentEvent('agent.final_answer', { sessionId, model: modelResult.model || null, mode, answerLength: response.length })
  trace.push('Completed', mode === 'ollama' ? 'Ollama response' : 'Deterministic fallback')
  return { conversation: safeConversation(session), response, mode, model: modelResult.model || null, ollama: modelResult.available ? { available: true, model: modelResult.model } : { available: false, reason: modelResult.reason }, clarification, outcomes, statuses: trace.events }
}

export async function getAgentRuntimeStatus() {
  const ollama = await checkOllama()
  return { provider: ollama.available ? 'ollama' : 'deterministic-fallback', ollama }
}

export const __agentTesting = { fallbackDecision, normalizeClarification, augmentIntentToolCalls }
