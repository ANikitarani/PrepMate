import { Router } from 'express'
import { getApiInfo, getHealth } from '../controllers/healthController.js'

const router = Router()

router.get('/', getApiInfo)
router.get('/health', getHealth)

export default router
