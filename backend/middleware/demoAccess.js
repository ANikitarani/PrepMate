import { getDatabaseStatus } from '../config/db.js'
import ApiError from '../utils/ApiError.js'
import { recordSafetyEvent } from '../services/safetyService.js'

export function requireDemoMode(_req, _res, next) {
  const enabled = process.env.NODE_ENV !== 'production' && process.env.DEMO_MODE !== 'false'
  if (!enabled) return next(new ApiError(403, 'Demo data access is disabled. Configure production authentication before enabling user data APIs.'))
  return next()
}

export function requireDatabase(_req, _res, next) {
  if (!getDatabaseStatus().connected) return next(new ApiError(503, 'Database is unavailable. Check the server connection and try again.'))
  return next()
}

export function requireDemoScope(req, _res, next) {
  if (req.path === '/demo/initialize' || req.path === '/demo/reset') return next()
  if (req.method === 'POST' && req.path === '/users') return next()

  const scopeId = req.get('X-Demo-User-Id')
  if (!scopeId || !/^[a-f\d]{24}$/i.test(scopeId)) return next(new ApiError(403, 'A valid demo profile scope is required for this request.'))

  const requestedUserId = req.params.userId || req.body?.userId || (req.path.startsWith('/users/') ? req.params.id : null)
  if (requestedUserId && requestedUserId !== scopeId) {
    const error = new ApiError(403, 'The requested profile does not match the active demo profile scope.')
    return recordSafetyEvent({ userId: scopeId, eventType: 'unauthorized_profile_access', description: 'A request attempted to access a profile outside the active demo scope.' }).catch(() => {}).then(() => next(error))
  }

  req.demoUserId = scopeId
  return next()
}
