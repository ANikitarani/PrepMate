import { validationResult } from 'express-validator'
import ApiError from '../utils/ApiError.js'

export default function validateRequest(req, _res, next) {
  const result = validationResult(req)
  if (!result.isEmpty()) {
    const details = result.array({ onlyFirstError: true }).map(({ path, msg }) => ({ field: path, message: msg }))
    return next(new ApiError(400, 'Request validation failed.', details))
  }
  return next()
}
