import AgentActionLog from '../models/AgentActionLog.js'
import SafetyEvent from '../models/SafetyEvent.js'
import asyncHandler from '../utils/asyncHandler.js'
import { requireDemoUser, sendData } from '../services/resourceService.js'

export const getAgentLogs = asyncHandler(async (req, res) => {
  await requireDemoUser(req.params.userId, req.demoUserId)
  const logs = await AgentActionLog.find({ userId: req.params.userId }).sort({ timestamp: -1 }).limit(100)
  return sendData(res, logs)
})

export const getSafetyEvents = asyncHandler(async (req, res) => {
  await requireDemoUser(req.params.userId, req.demoUserId)
  const events = await SafetyEvent.find({ userId: req.params.userId }).sort({ timestamp: -1 }).limit(100)
  return sendData(res, events)
})
