import { validationResult } from 'express-validator'
import ApiError from '../utils/ApiError.js'
import { recordSafetyEvent } from '../services/safetyService.js'

export default function validateRequest(req, _res, next) {
  const result = validationResult(req)
  if (!result.isEmpty()) {
    const details = result.array({ onlyFirstError: true }).map(({ path, msg }) => ({ field: path, message: msg }))
    const error = new ApiError(400, 'Request validation failed.', details)
    if (req.demoUserId) return recordSafetyEvent({ userId: req.demoUserId, eventType: 'validation_failure', description: `Rejected request validation for fields: ${details.map(({ field }) => field).join(', ')}.` }).catch(() => {}).then(() => next(error))
    return next(error)
  }
  return next()
}
