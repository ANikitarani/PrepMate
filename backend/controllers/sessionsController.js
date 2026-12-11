import mongoose from 'mongoose'
import ChatSession from '../models/ChatSession.js'
import Feedback from '../models/Feedback.js'
import StudyTask from '../models/StudyTask.js'
import ApiError from '../utils/ApiError.js'
import asyncHandler from '../utils/asyncHandler.js'
import pick from '../utils/pick.js'
import { requireDemoOwnedRecord, requireDemoUser, sendData } from '../services/resourceService.js'
import { captureFeedbackMemory } from '../services/memoryService.js'
import { analyzeFeedback } from '../services/feedbackService.js'
import { buildLearningSnapshot } from '../services/sessionSnapshotService.js'
import { recordAgentAction, recordSafetyEvent } from '../services/safetyService.js'

const sessionWritable = ['title', 'messages', 'topicsCovered', 'status', 'tasksCompleted']
const feedbackWritable = ['rating', 'usefulness', 'difficultTopics', 'difficultyLevel', 'suggestions']

export const createSession = asyncHandler(async (req, res) => {
  await requireDemoUser(req.body.userId, req.demoUserId)
  let sessionNumber = req.body.sessionNumber
  if (!sessionNumber) {
    const last = await ChatSession.findOne({ userId: req.body.userId }).sort({ sessionNumber: -1 }).select('sessionNumber').lean()
    sessionNumber = (last?.sessionNumber || 0) + 1
  }
  const learningSnapshot = await buildLearningSnapshot(req.body.userId)
  const session = await ChatSession.create({ userId: req.body.userId, sessionNumber, learningSnapshot, ...pick(req.body, sessionWritable) })
  return sendData(res, session, 201)
})

export const getSessions = asyncHandler(async (req, res) => {
  await requireDemoUser(req.params.userId, req.demoUserId)
  const sessions = await ChatSession.find({ userId: req.params.userId }).sort({ sessionNumber: 1 }).limit(100)
  return sendData(res, sessions)
})

export const getSessionDetails = asyncHandler(async (req, res) => {
  const session = await requireDemoOwnedRecord(ChatSession, req.params.sessionId, req.demoUserId)
  return sendData(res, session)
})

export const updateSession = asyncHandler(async (req, res) => {
  const session = await requireDemoOwnedRecord(ChatSession, req.params.id, req.demoUserId)
  Object.assign(session, pick(req.body, sessionWritable))
  await session.save()
  return sendData(res, session)
})

export const createFeedback = asyncHandler(async (req, res) => {
  await requireDemoUser(req.body.userId, req.demoUserId)
  const session = await ChatSession.findOne({ _id: req.body.sessionId, userId: req.body.userId })
  if (!session) {
    if (await ChatSession.exists({ _id: req.body.sessionId })) await recordSafetyEvent({ userId: req.demoUserId, eventType: 'unauthorized_record_access', description: 'Rejected feedback linked to a session outside the active profile.' })
    throw new ApiError(404, 'Session was not found for this demo profile.')
  }
  const feedback = await Feedback.create(pick(req.body, ['userId', 'sessionId', ...feedbackWritable]))
  await captureFeedbackMemory(req.body.userId, feedback)
  await recordAgentAction({ userId: req.demoUserId, action: 'recordSessionFeedback', toolName: 'recordFeedback', inputSummary: `Rating ${feedback.rating}/5; usefulness ${feedback.usefulness}/5; ${feedback.difficultTopics.length} difficult topic(s).`, decisionSummary: 'Stored feedback and passed its topic and difficulty signals to the learning memory.', resultSummary: 'Session feedback saved and learning memory updated.', status: 'completed' })
  return sendData(res, feedback, 201)
})

export const getFeedback = asyncHandler(async (req, res) => {
  await requireDemoUser(req.params.userId, req.demoUserId)
  const feedback = await Feedback.find({ userId: req.params.userId }).sort({ createdAt: -1 }).limit(100)
  return sendData(res, feedback)
})

export const getFeedbackAnalysis = asyncHandler(async (req, res) => {
  await requireDemoUser(req.params.userId, req.demoUserId)
  const records = await Feedback.find({ userId: req.params.userId }).sort({ createdAt: 1 }).limit(200).lean()
  const sessions = await ChatSession.find({ userId: req.params.userId }).select('_id sessionNumber learningSnapshot').lean()
  const byId = new Map(sessions.map((item) => [String(item._id), item]))
  const tasks = await StudyTask.aggregate([{ $match: { userId: new mongoose.Types.ObjectId(req.params.userId) } }, { $group: { _id: '$status', count: { $sum: 1 } } }])
  const taskCounts = Object.fromEntries(tasks.map((item) => [item._id, item.count]))
  return sendData(res, {
    ...analyzeFeedback(records.map((item) => ({ ...item, sessionNumber: byId.get(String(item.sessionId))?.sessionNumber, recommendations: byId.get(String(item.sessionId))?.learningSnapshot?.recommendations || [] }))),
    completedTasks: taskCounts.completed || 0,
    pendingTasks: (taskCounts.pending || 0) + (taskCounts.in_progress || 0),
  })
})
