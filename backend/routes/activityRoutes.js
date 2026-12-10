import { Router } from 'express'
import { getAgentLogs, getSafetyEvents } from '../controllers/activityController.js'
import validateRequest from '../middleware/validateRequest.js'
import { userIdParamRules } from '../middleware/validators.js'

const router = Router()
router.get('/agent-logs/:userId', userIdParamRules, validateRequest, getAgentLogs)
router.get('/safety-events/:userId', userIdParamRules, validateRequest, getSafetyEvents)
export default router
