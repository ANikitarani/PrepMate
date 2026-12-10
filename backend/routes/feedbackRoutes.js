import { Router } from 'express'
import { createFeedback, getFeedback, getFeedbackAnalysis } from '../controllers/sessionsController.js'
import validateRequest from '../middleware/validateRequest.js'
import { feedbackRules, userIdParamRules } from '../middleware/validators.js'

const router = Router()
router.post('/', feedbackRules, validateRequest, createFeedback)
router.get('/:userId/analysis', userIdParamRules, validateRequest, getFeedbackAnalysis)
router.get('/:userId', userIdParamRules, validateRequest, getFeedback)
export default router
