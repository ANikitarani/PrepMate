import ChatSession from '../models/ChatSession.js'
import ApiError from '../utils/ApiError.js'
import asyncHandler from '../utils/asyncHandler.js'
import { requireDemoUser, sendData } from '../services/resourceService.js'
import { getAgentRuntimeStatus, runAgentMessage } from '../services/agent/agentOrchestrator.js'

export const getAgentStatus = asyncHandler(async (_req, res) => sendData(res, await getAgentRuntimeStatus()))

export const createConversation = asyncHandler(async (req, res) => {
  await requireDemoUser(req.body.userId, req.demoUserId)
  const last = await ChatSession.findOne({ userId: req.body.userId }).sort({ sessionNumber: -1 }).select('sessionNumber').lean()
  const session = await ChatSession.create({ userId: req.body.userId, sessionNumber: (last?.sessionNumber || 0) + 1, title: 'New conversation', status: 'active', agentEnabled: true })
  return sendData(res, session, 201)
})

export const listConversations = asyncHandler(async (req, res) => {
  await requireDemoUser(req.params.userId, req.demoUserId)
  const sessions = await ChatSession.find({ userId: req.params.userId, agentEnabled: true }).sort({ updatedAt: -1 }).limit(100).select('sessionNumber title messages status agentState createdAt updatedAt')
  return sendData(res, sessions)
})

export const sendAgentMessage = asyncHandler(async (req, res) => {
  await requireDemoUser(req.demoUserId, req.demoUserId)
  const response = await runAgentMessage({ userId: req.demoUserId, sessionId: req.params.sessionId, message: req.body.message.trim() })
  return sendData(res, response)
})

export const getAgentConversation = asyncHandler(async (req, res) => {
  await requireDemoUser(req.demoUserId, req.demoUserId)
  const session = await ChatSession.findOne({ _id: req.params.sessionId, userId: req.demoUserId, agentEnabled: true })
  if (!session) throw new ApiError(404, 'Conversation session was not found for this profile.')
  return sendData(res, session)
})
