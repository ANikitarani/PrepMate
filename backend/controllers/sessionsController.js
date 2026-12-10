import ChatSession from '../models/ChatSession.js'
import Feedback from '../models/Feedback.js'
import ApiError from '../utils/ApiError.js'
import asyncHandler from '../utils/asyncHandler.js'
import pick from '../utils/pick.js'
import { requireDemoOwnedRecord, requireDemoUser, sendData } from '../services/resourceService.js'
import { captureFeedbackMemory } from '../services/memoryService.js'

const sessionWritable = ['title', 'messages', 'topicsCovered', 'status', 'tasksCompleted']
const feedbackWritable = ['rating', 'usefulness', 'difficultTopics', 'difficultyLevel', 'suggestions']

export const createSession = asyncHandler(async (req, res) => {
  await requireDemoUser(req.body.userId, req.demoUserId)
  let sessionNumber = req.body.sessionNumber
  if (!sessionNumber) {
    const last = await ChatSession.findOne({ userId: req.body.userId }).sort({ sessionNumber: -1 }).select('sessionNumber').lean()
    sessionNumber = (last?.sessionNumber || 0) + 1
  }
  const session = await ChatSession.create({ userId: req.body.userId, sessionNumber, ...pick(req.body, sessionWritable) })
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
  if (!session) throw new ApiError(404, 'Session was not found for this demo profile.')
  const feedback = await Feedback.create(pick(req.body, ['userId', 'sessionId', ...feedbackWritable]))
  await captureFeedbackMemory(req.body.userId, feedback)
  return sendData(res, feedback, 201)
})

export const getFeedback = asyncHandler(async (req, res) => {
  await requireDemoUser(req.params.userId, req.demoUserId)
  const feedback = await Feedback.find({ userId: req.params.userId }).sort({ createdAt: -1 }).limit(100)
  return sendData(res, feedback)
})
