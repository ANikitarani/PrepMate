import User from '../models/User.js'
import ApiError from '../utils/ApiError.js'
import asyncHandler from '../utils/asyncHandler.js'
import pick from '../utils/pick.js'
import { requireDemoUser, sendData } from '../services/resourceService.js'

const writable = ['name', 'email', 'profileImage', 'learningGoal', 'currentSkillLevel', 'dailyStudyGoal']

export const createUser = asyncHandler(async (req, res) => {
  const user = await User.create({ ...pick(req.body, writable), isDemo: true })
  return sendData(res, user, 201, { mode: 'demo' })
})

export const getUser = asyncHandler(async (req, res) => sendData(res, await requireDemoUser(req.params.id, req.demoUserId), 200, { mode: 'demo' }))

export const updateUser = asyncHandler(async (req, res) => {
  const user = await requireDemoUser(req.params.id, req.demoUserId)
  Object.assign(user, pick(req.body, writable))
  await user.save()
  return sendData(res, user, 200, { mode: 'demo' })
})
