import LearningPlan from '../models/LearningPlan.js'
import StudyTask from '../models/StudyTask.js'
import ApiError from '../utils/ApiError.js'
import asyncHandler from '../utils/asyncHandler.js'
import pick from '../utils/pick.js'
import { requireDemoOwnedRecord, requireDemoUser, sendData } from '../services/resourceService.js'
import { captureTaskCompletionMemory } from '../services/memoryService.js'
import { recordAgentAction, recordSafetyEvent } from '../services/safetyService.js'

const writable = ['title', 'description', 'topic', 'difficulty', 'priority', 'estimatedDuration', 'status']

export const createTask = asyncHandler(async (req, res) => {
  await requireDemoUser(req.body.userId, req.demoUserId)
  const plan = await LearningPlan.findOne({ _id: req.body.learningPlanId, userId: req.body.userId })
  if (!plan) throw new ApiError(404, 'Learning plan was not found for this demo profile.')
  const fields = pick(req.body, ['userId', 'learningPlanId', ...writable])
  if (fields.status === 'completed') fields.completedAt = new Date()
  const task = await StudyTask.create(fields)
  return sendData(res, task, 201)
})

export const getTasks = asyncHandler(async (req, res) => {
  await requireDemoUser(req.params.userId, req.demoUserId)
  const tasks = await StudyTask.find({ userId: req.params.userId }).sort({ createdAt: 1 })
  return sendData(res, tasks)
})

export const updateTask = asyncHandler(async (req, res) => {
  const task = await requireDemoOwnedRecord(StudyTask, req.params.id, req.demoUserId)
  Object.assign(task, pick(req.body, writable))
  if (task.status === 'completed') task.completedAt ||= new Date()
  else task.completedAt = null
  await task.save()
  await captureTaskCompletionMemory(task.userId, task)
  return sendData(res, task)
})

export const completeTask = asyncHandler(async (req, res) => {
  const task = await requireDemoOwnedRecord(StudyTask, req.params.id, req.demoUserId)
  task.status = 'completed'
  task.completedAt ||= new Date()
  await task.save()
  await captureTaskCompletionMemory(task.userId, task)
  return sendData(res, task)
})

export const deleteTask = asyncHandler(async (req, res) => {
  if (req.body?.confirmation !== 'DELETE_STUDY_TASK') {
    await recordSafetyEvent({ userId: req.demoUserId, eventType: 'confirmation_required', description: 'Deleting a study task requires explicit server-checked confirmation.' })
    throw new ApiError(400, 'Confirm with DELETE_STUDY_TASK to delete this task.')
  }
  const task = await requireDemoOwnedRecord(StudyTask, req.params.id, req.demoUserId)
  await task.deleteOne()
  await recordAgentAction({ userId: req.demoUserId, action: 'deleteStudyTask', toolName: 'deleteStudyTask', inputSummary: 'Explicit confirmation supplied.', decisionSummary: 'User confirmed deletion of the selected study task.', resultSummary: 'Study task deleted.', status: 'completed' })
  return res.json({ success: true, message: 'Study task was deleted.' })
})
