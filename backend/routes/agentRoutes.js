import { Router } from 'express'
import { body, param, query } from 'express-validator'
import { createConversation, getAgentConversation, getAgentStatus, getNextTaskRecommendation, listConversations, sendAgentMessage } from '../controllers/agentController.js'
import validateRequest from '../middleware/validateRequest.js'
import { userIdParamRules } from '../middleware/validators.js'
import agentRateLimit from '../middleware/agentRateLimit.js'

const router = Router()

router.get('/status', getAgentStatus)
router.get('/recommendations/next', [query('maxMinutes').optional().isInt({ min: 5, max: 600 }).toInt()], validateRequest, getNextTaskRecommendation)
router.post('/sessions', [body('userId').isMongoId()], validateRequest, createConversation)
router.get('/sessions/:userId', userIdParamRules, validateRequest, listConversations)
router.get('/sessions/:sessionId/details', [param('sessionId').isMongoId()], validateRequest, getAgentConversation)
router.post('/sessions/:sessionId/messages', agentRateLimit, [param('sessionId').isMongoId(), body('message').isString().trim().isLength({ min: 1, max: 5000 })], validateRequest, sendAgentMessage)

export default router
