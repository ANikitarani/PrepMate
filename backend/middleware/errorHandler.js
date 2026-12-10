import ApiError from '../utils/ApiError.js'
import { recordSafetyEvent } from '../services/safetyService.js'

export function notFound(req, _res, next) {
  next(new ApiError(404, `Route not found: ${req.path}`))
}

export function errorHandler(error, req, res, _next) {
  if (res.headersSent) return
  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, message: 'Request body must contain valid JSON.' })
  }

  let status = error.statusCode || error.status || 500
  let message = error.message
  if (req.demoUserId && (status === 400 || status === 403 || error.code === 11000)) {
    const eventType = status === 403 ? 'unauthorized_access' : status === 400 ? 'invalid_request' : 'rejected_duplicate_action'
    void recordSafetyEvent({ userId: req.demoUserId, eventType, description: 'The API rejected a request after server-side validation.' }).catch(() => {})
  }
  if (error.code === 11000) {
    status = 409
    message = 'A record with that unique value already exists.'
  } else if (error.name === 'CastError') {
    status = 400
    message = 'A supplied identifier or value is invalid.'
  } else if (error.name === 'ValidationError') {
    status = 400
    message = 'The supplied data did not pass validation.'
  } else if (status >= 500) {
    message = 'The request could not be completed. Please try again.'
  }

  return res.status(status).json({
    success: false,
    message,
    ...(error.details ? { errors: error.details } : {}),
  })
}
