import User from '../models/User.js'
import ApiError from '../utils/ApiError.js'
import { recordSafetyEvent } from './safetyService.js'

export async function requireDemoUser(userId, scopeId) {
  if (scopeId && String(userId) !== String(scopeId)) {
    await recordSafetyEvent({ userId: scopeId, eventType: 'unauthorized_profile_access', description: 'A request attempted to use a profile other than the authenticated profile.' })
    throw new ApiError(404, 'Profile was not found.')
  }
  const user = await User.findOne({ _id: userId, isDemo: { $ne: true } })
  if (!user) throw new ApiError(404, 'Profile was not found.')
  return user
}

export async function requireDemoOwnedRecord(Model, id, scopeId) {
  const record = await Model.findOne({ _id: id, ...(scopeId ? { userId: scopeId } : {}) })
  if (!record) {
    if (scopeId && await Model.exists({ _id: id })) await recordSafetyEvent({ userId: scopeId, eventType: 'unauthorized_record_access', description: 'A request attempted to access a record outside the authenticated profile.' })
    throw new ApiError(404, 'Record was not found.')
  }
  await requireDemoUser(record.userId, scopeId)
  return record
}

export function sendData(res, data, status = 200, extra = {}) {
  return res.status(status).json({ success: true, data, ...extra })
}
