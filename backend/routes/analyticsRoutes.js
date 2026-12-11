import { Router } from 'express'
import { param, query } from 'express-validator'
import { getUserAnalytics } from '../controllers/analyticsController.js'
import validateRequest from '../middleware/validateRequest.js'

const router = Router()
router.get('/:userId', [param('userId').isMongoId(), query('days').optional().isIn(['7', '30', '90'])], validateRequest, getUserAnalytics)
export default router
