import axios from 'axios'

const api = axios.create({ baseURL: '/api', timeout: 10000, headers: { 'Content-Type': 'application/json' } })

api.interceptors.request.use((config) => {
  const demoUserId = typeof window !== 'undefined' ? window.sessionStorage.getItem('prepmate-demo-user-id') : null
  if (demoUserId) config.headers['X-Demo-User-Id'] = demoUserId
  return config
})

export async function getHealth() {
  const { data } = await api.get('/health')
  return data
}

const unwrap = async (request) => (await request).data
const dataOf = async (request) => (await request).data.data

export const demoApi = {
  initialize: () => dataOf(api.post('/demo/initialize')),
  reset: async () => {
    const result = await unwrap(api.post('/demo/reset', { confirmation: 'RESET_DEMO_DATA' }))
    if (typeof window !== 'undefined') window.sessionStorage.removeItem('prepmate-demo-user-id')
    return result
  },
  loadAdaptiveScenario: (userId) => dataOf(api.post('/demo/adaptive-scenario', { userId })),
}

export const userApi = {
  create: async (payload) => {
    const user = await dataOf(api.post('/users', payload))
    if (typeof window !== 'undefined') window.sessionStorage.setItem('prepmate-demo-user-id', user._id)
    return user
  },
  get: (id) => dataOf(api.get(`/users/${id}`)),
  update: (id, payload) => dataOf(api.put(`/users/${id}`, payload)),
}

export const planApi = {
  create: (payload) => dataOf(api.post('/plans', payload)),
  list: (userId) => dataOf(api.get(`/plans/${userId}`)),
  update: (id, payload) => dataOf(api.put(`/plans/${id}`, payload)),
  remove: (id) => unwrap(api.delete(`/plans/${id}`, { data: { confirmation: 'DELETE_LEARNING_PLAN' } })),
}

export const taskApi = {
  create: (payload) => dataOf(api.post('/tasks', payload)),
  list: (userId) => dataOf(api.get(`/tasks/${userId}`)),
  update: (id, payload) => dataOf(api.put(`/tasks/${id}`, payload)),
  complete: (id) => dataOf(api.patch(`/tasks/${id}/complete`)),
  remove: (id) => unwrap(api.delete(`/tasks/${id}`, { data: { confirmation: 'DELETE_STUDY_TASK' } })),
}

export const memoryApi = {
  get: (userId) => dataOf(api.get(`/memory/${userId}`)),
  update: (userId, payload) => dataOf(api.put(`/memory/${userId}`, payload)),
  history: (userId) => dataOf(api.get(`/memory/${userId}/history`)),
  summary: (userId) => dataOf(api.get(`/memory/${userId}/summary`)),
  search: (userId, query) => dataOf(api.get(`/memory/${userId}/search`, { params: { q: query } })),
  clear: (userId) => dataOf(api.delete(`/memory/${userId}`, { data: { confirmation: 'CLEAR_AGENT_MEMORY' } })),
}

export const sessionApi = {
  create: (payload) => dataOf(api.post('/sessions', payload)),
  list: (userId) => dataOf(api.get(`/sessions/${userId}`)),
  get: (id) => dataOf(api.get(`/sessions/details/${id}`)),
  update: (id, payload) => dataOf(api.put(`/sessions/${id}`, payload)),
}

export const feedbackApi = {
  create: (payload) => dataOf(api.post('/feedback', payload)),
  list: (userId) => dataOf(api.get(`/feedback/${userId}`)),
  analysis: (userId) => dataOf(api.get(`/feedback/${userId}/analysis`)),
}

export const activityApi = {
  logs: (userId) => dataOf(api.get(`/agent-logs/${userId}`)),
  safetyEvents: (userId) => dataOf(api.get(`/safety-events/${userId}`)),
}

export const agentApi = {
  status: () => dataOf(api.get('/agent/status')),
  recommendation: (maxMinutes) => dataOf(api.get('/agent/recommendations/next', { params: maxMinutes ? { maxMinutes } : {} })),
  conversations: (userId) => dataOf(api.get(`/agent/sessions/${userId}`)),
  createConversation: (userId) => dataOf(api.post('/agent/sessions', { userId })),
  getConversation: (sessionId) => dataOf(api.get(`/agent/sessions/${sessionId}/details`)),
  sendMessage: (sessionId, message) => dataOf(api.post(`/agent/sessions/${sessionId}/messages`, { message }, { timeout: 120000 })),
}

export default api
