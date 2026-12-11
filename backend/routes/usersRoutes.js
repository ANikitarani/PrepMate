import { Router } from 'express'
import { getUser, updateUser } from '../controllers/usersController.js'
import validateRequest from '../middleware/validateRequest.js'
import { updateUserRules, objectIdParam } from '../middleware/validators.js'

const router = Router()
router.get('/:id', objectIdParam(), validateRequest, getUser)
router.put('/:id', updateUserRules, validateRequest, updateUser)
export default router
