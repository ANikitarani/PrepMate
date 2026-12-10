import { getDatabaseStatus } from '../config/db.js'

export function getHealth(_req, res) {
  const database = getDatabaseStatus()
  res.json({
    success: true,
    application: 'PrepMate AI',
    backend: { status: 'running' },
    database: { status: database.status, connected: database.connected, ...(database.error ? { error: database.error } : {}) },
    message: 'PrepMate AI backend is running',
  })
}

export function getApiInfo(_req, res) {
  res.json({ success: true, name: 'PrepMate AI API', version: '1.0.0', health: '/api/health', dataMode: 'demo-only' })
}
