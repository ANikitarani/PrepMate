import { Router } from 'express'
import { body } from 'express-validator'
import { initializeDemo, loadAdaptiveScenario, resetDemo } from '../controllers/demoController.js'
import validateRequest from '../middleware/validateRequest.js'

const router = Router()
router.post('/initialize', initializeDemo)
router.post('/adaptive-scenario', body('userId').isMongoId(), validateRequest, loadAdaptiveScenario)
router.post('/reset', body('confirmation').isString().withMessage('A confirmation phrase is required.'), validateRequest, resetDemo)
export default router
