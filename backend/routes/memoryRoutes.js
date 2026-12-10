import { Router } from 'express'
import { deleteMemory, getMemory, getMemoryHistory, searchMemory, summarizeLearningHistory, updateMemory } from '../controllers/memoryController.js'
import validateRequest from '../middleware/validateRequest.js'
import { updateMemoryRules, userIdParamRules } from '../middleware/validators.js'
import { body, query } from 'express-validator'

const router = Router()
router.get('/:userId/history', [...userIdParamRules, query('limit').optional().isInt({ min: 1, max: 100 }).toInt()], validateRequest, getMemoryHistory)
router.get('/:userId/summary', userIdParamRules, validateRequest, summarizeLearningHistory)
router.get('/:userId/search', [...userIdParamRules, query('q').isString().trim().isLength({ min: 1, max: 100 })], validateRequest, searchMemory)
router.get('/:userId', userIdParamRules, validateRequest, getMemory)
router.put('/:userId', updateMemoryRules, validateRequest, updateMemory)
router.delete('/:userId', [...userIdParamRules, body('confirmation').equals('CLEAR_AGENT_MEMORY')], validateRequest, deleteMemory)
export default router
