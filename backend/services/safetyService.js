import mongoose from 'mongoose'
import AgentActionLog from '../models/AgentActionLog.js'
import SafetyEvent from '../models/SafetyEvent.js'
import User from '../models/User.js'

export function redactAuditText(value, maxLength = 1000) {
  return String(value || '')
    .replace(/\b(password|passphrase|api[_ -]?key|secret|access[_ -]?token|refresh[_ -]?token)\b\s*[:=]\s*("[^"]*"|'[^']*'|[^\s,;]+)/gi, '$1=[redacted]')
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]{12,}={0,2}/gi, 'Bearer [redacted]')
    .replace(/\bsk-[A-Za-z0-9_-]{20,}\b|\bAKIA[0-9A-Z]{16}\b/g, '[redacted-secret]')
    .replace(/\b[^\s@]+@[^\s@]+\.[^\s@]+\b/g, '[redacted-email]')
    .replace(/https?:\/\/\S+/g, '[redacted-url]')
    .slice(0, maxLength)
}

export async function recordSafetyEvent({ userId, eventType, description, status = 'open' }) {
  if (!mongoose.isValidObjectId(userId) || !await User.exists({ _id: userId, isDemo: { $ne: true } })) return null
  return SafetyEvent.create({ userId, eventType: redactAuditText(eventType, 100), description: redactAuditText(description, 1200), status })
}

export async function recordAgentAction({ userId, action, toolName, inputSummary = '', decisionSummary = '', resultSummary = '', status = 'completed' }) {
  if (!mongoose.isValidObjectId(userId)) return null
  return AgentActionLog.create({ userId, action: redactAuditText(action, 200), toolName: redactAuditText(toolName, 100), inputSummary: redactAuditText(inputSummary, 1000), decisionSummary: redactAuditText(decisionSummary, 500), resultSummary: redactAuditText(resultSummary, 1200), status })
}

const permissions = new Set(['write:plans', 'write:tasks', 'read:progress', 'read:memory', 'write:memory', 'read:tasks', 'write:feedback', 'read:sessions'])

export async function authorizeToolExecution({ userId, definition }) {
  if (!definition || !permissions.has(definition.permission)) {
    await recordSafetyEvent({ userId, eventType: 'blocked_tool_call', description: 'A tool request did not match a registered permission policy.' })
    throw new Error('Requested tool is not authorized by the server policy.')
  }
  if (!mongoose.isValidObjectId(userId) || !await User.exists({ _id: userId, isDemo: { $ne: true } })) {
    await recordSafetyEvent({ userId, eventType: 'unauthorized_tool_access', description: `Rejected ${definition.name} because the active profile is not authorized.` })
    throw new Error('This profile is not authorized to execute the requested tool.')
  }
  return true
}
