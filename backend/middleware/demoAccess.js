import { getDatabaseStatus } from '../config/db.js'
import ApiError from '../utils/ApiError.js'

export function requireDatabase(_req, _res, next) {
  if (!getDatabaseStatus().connected) return next(new ApiError(503, 'Database is unavailable. Check the server connection and try again.'))
  return next()
}
