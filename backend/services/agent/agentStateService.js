export const AGENT_STATES = Object.freeze([
  'Understanding request', 'Retrieving memory', 'Planning tasks', 'Selecting tools',
  'Executing action', 'Saving progress', 'Completed',
])

export function createStatusTrace() {
  const events = []
  return {
    events,
    push(state, detail = '') { events.push({ state, detail, at: new Date().toISOString() }) },
  }
}

export function safeConversation(session) {
  return { id: String(session._id), sessionNumber: session.sessionNumber, title: session.title, messages: session.messages, agentState: session.agentState }
}
