export function notFound(req, res, _next) {
  res.status(404).json({ success: false, message: `Route not found: ${req.originalUrl}` })
}

export function errorHandler(error, _req, res, _next) {
  const status = error.status || 500
  res.status(status).json({ success: false, message: status === 500 ? 'Internal server error' : error.message })
}
