import LearningPlan from '../models/LearningPlan.js'
import StudyTask from '../models/StudyTask.js'
import ApiError from '../utils/ApiError.js'
import asyncHandler from '../utils/asyncHandler.js'
import pick from '../utils/pick.js'
import { requireDemoOwnedRecord, requireDemoUser, sendData } from '../services/resourceService.js'
import { recordAgentAction, recordSafetyEvent } from '../services/safetyService.js'

const writable = ['title', 'description', 'targetRole', 'startDate', 'targetDate', 'status']

export const createPlan = asyncHandler(async (req, res) => {
  await requireDemoUser(req.body.userId, req.demoUserId)
  if (req.body.targetDate && req.body.startDate && req.body.targetDate < req.body.startDate) throw new ApiError(400, 'targetDate must be on or after startDate.')
  const plan = await LearningPlan.create(pick(req.body, ['userId', ...writable]))
  return sendData(res, plan, 201)
})

export const getPlans = asyncHandler(async (req, res) => {
  await requireDemoUser(req.params.userId, req.demoUserId)
  const plans = await LearningPlan.find({ userId: req.params.userId }).sort({ createdAt: -1 })
  return sendData(res, plans)
})

export const updatePlan = asyncHandler(async (req, res) => {
  const plan = await requireDemoOwnedRecord(LearningPlan, req.params.id, req.demoUserId)
  const updates = pick(req.body, writable)
  const startDate = updates.startDate || plan.startDate
  const targetDate = updates.targetDate || plan.targetDate
  if (targetDate && startDate && targetDate < startDate) throw new ApiError(400, 'targetDate must be on or after startDate.')
  Object.assign(plan, updates)
  await plan.save()
  return sendData(res, plan)
})

export const deletePlan = asyncHandler(async (req, res) => {
  if (req.body?.confirmation !== 'DELETE_LEARNING_PLAN') {
    await recordSafetyEvent({ userId: req.demoUserId, eventType: 'confirmation_required', description: 'Deleting a learning plan and its tasks requires explicit server-checked confirmation.' })
    throw new ApiError(400, 'Confirm with DELETE_LEARNING_PLAN to delete this plan and its tasks.')
  }
  const plan = await requireDemoOwnedRecord(LearningPlan, req.params.id, req.demoUserId)
  await StudyTask.deleteMany({ userId: plan.userId, learningPlanId: plan._id })
  await plan.deleteOne()
  await recordAgentAction({ userId: req.demoUserId, action: 'deleteLearningPlan', toolName: 'deleteLearningPlan', inputSummary: 'Explicit confirmation supplied.', decisionSummary: 'User confirmed deletion of the selected learning plan and its tasks.', resultSummary: 'Learning plan and related tasks deleted.', status: 'completed' })
  return res.json({ success: true, message: 'Learning plan and its tasks were deleted.' })
})
