const redact = (value) => String(value || '')
  .replace(/\b(?:api[_-]?key|token|password|secret)\s*[=:]\s*[^\s,;]+/gi, '$1=[redacted]')
  .replace(/\b\S+@\S+\b/g, '[redacted-email]')
  .replace(/https?:\/\/\S+/gi, '[redacted-url]')
  .slice(0, 500)

function safeValue(value, depth = 0) {
  if (depth > 3 || value === undefined) return undefined
  if (typeof value === 'string') return redact(value)
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => safeValue(item, depth + 1))
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).slice(0, 30).map(([key, item]) => [key, safeValue(item, depth + 1)]))
  }
  return value
}

export function logAgentEvent(event, details = {}) {
  const safeDetails = {}
  for (const [key, value] of Object.entries(details)) {
    if (key === 'message' || key === 'incomingMessage' || key === 'answer' || key === 'finalAnswer') safeDetails[key] = redact(value)
    else safeDetails[key] = safeValue(value)
  }
  console.info(JSON.stringify({ event, at: new Date().toISOString(), ...safeDetails }))
}
