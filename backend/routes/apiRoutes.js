import { Router } from 'express'
import { getApiInfo, getHealth } from '../controllers/healthController.js'
import { requireDatabase } from '../middleware/demoAccess.js'
import { authenticate } from '../middleware/authMiddleware.js'
import { requireCsrf } from '../middleware/csrfMiddleware.js'
import authRoutes from './authRoutes.js'
import usersRoutes from './usersRoutes.js'
import plansRoutes from './plansRoutes.js'
import tasksRoutes from './tasksRoutes.js'
import memoryRoutes from './memoryRoutes.js'
import sessionsRoutes from './sessionsRoutes.js'
import feedbackRoutes from './feedbackRoutes.js'
import activityRoutes from './activityRoutes.js'
import agentRoutes from './agentRoutes.js'
import analyticsRoutes from './analyticsRoutes.js'

const router = Router()

router.get('/', getApiInfo)
router.get('/health', getHealth)
router.use(requireDatabase)
router.use('/auth', authRoutes)
router.use(authenticate)
router.use(requireCsrf)
router.use('/agent', agentRoutes)
router.use('/analytics', analyticsRoutes)
router.use('/users', usersRoutes)
router.use('/plans', plansRoutes)
router.use('/tasks', tasksRoutes)
router.use('/memory', memoryRoutes)
router.use('/sessions', sessionsRoutes)
router.use('/feedback', feedbackRoutes)
router.use('/', activityRoutes)

export default router
