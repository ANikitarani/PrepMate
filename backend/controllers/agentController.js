import ChatSession from '../models/ChatSession.js'
import mongoose from 'mongoose'
import ApiError from '../utils/ApiError.js'
import asyncHandler from '../utils/asyncHandler.js'
import { requireDemoUser, sendData } from '../services/resourceService.js'
import { getAgentRuntimeStatus, runAgentMessage } from '../services/agent/agentOrchestrator.js'
import { executeTool } from '../services/agent/toolRegistry.js'
import { buildLearningSnapshot } from '../services/sessionSnapshotService.js'
import { recordAgentAction } from '../services/safetyService.js'
import { recordSafetyEvent } from '../services/safetyService.js'

export const getAgentStatus = asyncHandler(async (_req, res) => sendData(res, await getAgentRuntimeStatus()))

export const getNextTaskRecommendation = asyncHandler(async (req, res) => {
  const user = await requireDemoUser(req.demoUserId, req.demoUserId)
  const maxMinutes = req.query.maxMinutes ? Number(req.query.maxMinutes) : user.dailyStudyGoal
  const recommendation = await executeTool('recommendNextTask', { maxMinutes }, { userId: req.demoUserId, rememberRecommendation: false })
  await recordAgentAction({ userId: req.demoUserId, action: `recommendation:${new mongoose.Types.ObjectId()}`, toolName: 'recommendNextTask', inputSummary: `Requested from learning plan page; time limit ${maxMinutes} minutes.`, decisionSummary: 'Selected the highest-ranked pending task using study time, weak topics, feedback, completion history, and task priority.', resultSummary: recommendation.summary, status: 'completed' })
  return sendData(res, { task: recommendation.data, explanation: recommendation.summary })
})

export const createConversation = asyncHandler(async (req, res) => {
  const user = await requireDemoUser(req.body.userId, req.demoUserId)
  const last = await ChatSession.findOne({ userId: req.body.userId }).sort({ sessionNumber: -1 }).select('sessionNumber').lean()
  const session = await ChatSession.create({ userId: req.body.userId, sessionNumber: (last?.sessionNumber || 0) + 1, title: 'New conversation', status: 'active', agentEnabled: true, learningSnapshot: await buildLearningSnapshot(user._id) })
  return sendData(res, session, 201)
})

export const listConversations = asyncHandler(async (req, res) => {
  await requireDemoUser(req.params.userId, req.demoUserId)
  const sessions = await ChatSession.find({ userId: req.params.userId, agentEnabled: true }).sort({ updatedAt: -1 }).limit(100).select('sessionNumber title messages status agentState createdAt updatedAt')
  return sendData(res, sessions)
})

export const sendAgentMessage = asyncHandler(async (req, res) => {
  await requireDemoUser(req.demoUserId, req.demoUserId)
  if (!await ChatSession.exists({ _id: req.params.sessionId, userId: req.demoUserId, agentEnabled: true }) && await ChatSession.exists({ _id: req.params.sessionId })) {
    await recordSafetyEvent({ userId: req.demoUserId, eventType: 'unauthorized_conversation_access', description: 'Rejected a message request for a conversation outside the active profile.' })
  }
  const response = await runAgentMessage({ userId: req.demoUserId, sessionId: req.params.sessionId, message: req.body.message.trim() })
  return sendData(res, response)
})

export const getAgentConversation = asyncHandler(async (req, res) => {
  await requireDemoUser(req.demoUserId, req.demoUserId)
  const session = await ChatSession.findOne({ _id: req.params.sessionId, userId: req.demoUserId, agentEnabled: true })
  if (!session) {
    if (await ChatSession.exists({ _id: req.params.sessionId })) await recordSafetyEvent({ userId: req.demoUserId, eventType: 'unauthorized_conversation_access', description: 'Rejected conversation history access outside the active profile or agent session scope.' })
    throw new ApiError(404, 'Conversation session was not found for this profile.')
  }
  return sendData(res, session)
})
