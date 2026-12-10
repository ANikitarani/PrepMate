import { Router } from 'express'
import { completeTask, createTask, deleteTask, getTasks, updateTask } from '../controllers/tasksController.js'
import validateRequest from '../middleware/validateRequest.js'
import { createTaskRules, idParamRules, updateTaskRules, userIdParamRules } from '../middleware/validators.js'

const router = Router()
router.post('/', createTaskRules, validateRequest, createTask)
router.get('/:userId', userIdParamRules, validateRequest, getTasks)
router.patch('/:id/complete', idParamRules, validateRequest, completeTask)
router.put('/:id', updateTaskRules, validateRequest, updateTask)
router.delete('/:id', idParamRules, validateRequest, deleteTask)
export default router
