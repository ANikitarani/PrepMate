import { timingSafeEqual } from 'node:crypto'
import ApiError from '../utils/ApiError.js'
import { CSRF_COOKIE } from '../utils/tokenUtils.js'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

export function requireCsrf(req, _res, next) {
  if (SAFE_METHODS.has(req.method)) return next()
  const cookieToken = req.cookies?.[CSRF_COOKIE]
  const headerToken = req.get('X-CSRF-Token')
  if (!cookieToken || !headerToken) return next(new ApiError(403, 'A valid CSRF token is required.'))
  const left = Buffer.from(cookieToken)
  const right = Buffer.from(headerToken)
  if (left.length !== right.length || !timingSafeEqual(left, right)) return next(new ApiError(403, 'A valid CSRF token is required.'))
  return next()
}
