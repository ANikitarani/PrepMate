import { Router } from 'express'
import { getMemory, updateMemory } from '../controllers/memoryController.js'
import validateRequest from '../middleware/validateRequest.js'
import { updateMemoryRules, userIdParamRules } from '../middleware/validators.js'

const router = Router()
router.get('/:userId', userIdParamRules, validateRequest, getMemory)
router.put('/:userId', updateMemoryRules, validateRequest, updateMemory)
export default router
