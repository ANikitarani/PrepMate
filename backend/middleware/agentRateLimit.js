import ApiError from '../utils/ApiError.js'
import { recordSafetyEvent } from '../services/safetyService.js'

const windowMs = 5 * 60 * 1000
const maximumRequests = 30
const requests = new Map()

export default function agentRateLimit(req, _res, next) {
  const key = `${req.demoUserId || 'unscoped'}:${req.ip || 'unknown'}`
  const now = Date.now()
  const current = requests.get(key)
  const entry = !current || now - current.startedAt >= windowMs ? { startedAt: now, count: 0 } : current
  entry.count += 1
  requests.set(key, entry)
  if (requests.size > 5000) for (const [entryKey, item] of requests) if (now - item.startedAt >= windowMs) requests.delete(entryKey)
  if (entry.count <= maximumRequests) return next()
  const error = new ApiError(429, 'Agent message rate limit reached. Wait a few minutes and try again.')
  if (!req.demoUserId) return next(error)
  return recordSafetyEvent({ userId: req.demoUserId, eventType: 'rate_limit_exceeded', description: 'Agent message requests exceeded the per-profile rate limit.' }).catch(() => {}).then(() => next(error))
}
