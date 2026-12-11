import ApiError from '../utils/ApiError.js'
import asyncHandler from '../utils/asyncHandler.js'
import pick from '../utils/pick.js'
import { requireDemoUser, sendData } from '../services/resourceService.js'
import { scrubMemoryValue, updateAgentMemory } from '../services/memoryService.js'

const writable = ['name', 'profileImage', 'learningGoal', 'currentSkillLevel', 'dailyStudyGoal']

export const getUser = asyncHandler(async (req, res) => sendData(res, await requireDemoUser(req.params.id, req.demoUserId)))

export const updateUser = asyncHandler(async (req, res) => {
  const user = await requireDemoUser(req.params.id, req.demoUserId)
  const updates = pick(req.body, writable)
  if (updates.learningGoal !== undefined) updates.learningGoal = scrubMemoryValue(updates.learningGoal)
  Object.assign(user, updates)
  await user.save()
  const profileMemory = pick(updates, ['learningGoal', 'currentSkillLevel'])
  if (Object.keys(profileMemory).length) await updateAgentMemory({ userId: user._id, changes: profileMemory, source: 'user', summary: 'Synchronized learning goal or skill level from profile settings.' })
  return sendData(res, user)
})
