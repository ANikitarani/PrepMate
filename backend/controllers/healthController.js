export function getHealth(_req, res) {
  res.json({ success: true, message: 'PrepMate AI backend is running' })
}

export function getApiInfo(_req, res) {
  res.json({ success: true, name: 'PrepMate AI API', version: '1.0.0', health: '/api/health' })
}
