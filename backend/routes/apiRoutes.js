import { Router } from 'express'
import { getApiInfo, getHealth } from '../controllers/healthController.js'
import { requireDatabase, requireDemoMode, requireDemoScope } from '../middleware/demoAccess.js'
import usersRoutes from './usersRoutes.js'
import plansRoutes from './plansRoutes.js'
import tasksRoutes from './tasksRoutes.js'
import memoryRoutes from './memoryRoutes.js'
import sessionsRoutes from './sessionsRoutes.js'
import feedbackRoutes from './feedbackRoutes.js'
import activityRoutes from './activityRoutes.js'
import demoRoutes from './demoRoutes.js'
import agentRoutes from './agentRoutes.js'

const router = Router()

router.get('/', getApiInfo)
router.get('/health', getHealth)
router.use(requireDemoMode, requireDatabase, requireDemoScope)
router.use('/demo', demoRoutes)
router.use('/agent', agentRoutes)
router.use('/users', usersRoutes)
router.use('/plans', plansRoutes)
router.use('/tasks', tasksRoutes)
router.use('/memory', memoryRoutes)
router.use('/sessions', sessionsRoutes)
router.use('/feedback', feedbackRoutes)
router.use('/', activityRoutes)

export default router
