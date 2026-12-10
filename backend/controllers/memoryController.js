import AgentMemory from '../models/AgentMemory.js'
import asyncHandler from '../utils/asyncHandler.js'
import pick from '../utils/pick.js'
import { requireDemoUser, sendData } from '../services/resourceService.js'

const writable = ['learningGoal', 'strongTopics', 'weakTopics', 'preferredLearningStyle', 'completedTopics', 'learningPreferences']

export const getMemory = asyncHandler(async (req, res) => {
  await requireDemoUser(req.params.userId, req.demoUserId)
  const memory = await AgentMemory.findOne({ userId: req.params.userId })
  return sendData(res, memory)
})

export const updateMemory = asyncHandler(async (req, res) => {
  await requireDemoUser(req.params.userId, req.demoUserId)
  const memory = await AgentMemory.findOneAndUpdate(
    { userId: req.params.userId },
    { $set: pick(req.body, writable), $setOnInsert: { userId: req.params.userId } },
    { returnDocument: 'after', upsert: true, runValidators: true, setDefaultsOnInsert: true },
  )
  return sendData(res, memory)
})
