import { Router } from 'express'
import { createFeedback, createSession, getFeedback, getSessionDetails, getSessions, updateSession } from '../controllers/sessionsController.js'
import validateRequest from '../middleware/validateRequest.js'
import { createSessionRules, idParamRules, sessionIdParamRules, updateSessionRules, userIdParamRules } from '../middleware/validators.js'

const router = Router()
router.post('/', createSessionRules, validateRequest, createSession)
router.get('/details/:sessionId', sessionIdParamRules, validateRequest, getSessionDetails)
router.get('/:userId', userIdParamRules, validateRequest, getSessions)
router.put('/:id', updateSessionRules, validateRequest, updateSession)
export default router
