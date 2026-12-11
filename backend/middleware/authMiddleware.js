import User from '../models/User.js'
import ApiError from '../utils/ApiError.js'
import asyncHandler from '../utils/asyncHandler.js'
import { SESSION_COOKIE, verifySessionToken } from '../utils/tokenUtils.js'

export const authenticate = asyncHandler(async (req, _res, next) => {
  const token = req.cookies?.[SESSION_COOKIE]
  if (!token) throw new ApiError(401, 'Please log in to continue.')
  let claims
  try { claims = verifySessionToken(token) } catch { throw new ApiError(401, 'Your session has expired. Please log in again.') }
  const user = await User.findOne({ _id: claims.sub, isDemo: { $ne: true } }).select('+tokenVersion')
  if (!user || user.tokenVersion !== claims.ver) throw new ApiError(401, 'Your session is no longer valid. Please log in again.')
  req.authUser = user
  req.demoUserId = String(user._id) // Existing controllers use this verified identity for ownership filters.
  for (const requestedId of [req.params?.userId, req.body?.userId, req.params?.id && req.baseUrl.endsWith('/users') ? req.params.id : null]) {
    if (requestedId && String(requestedId) !== req.demoUserId) throw new ApiError(404, 'Resource was not found.')
  }
  return next()
})
