import { Router } from 'express'
import { createUser, getUser, updateUser } from '../controllers/usersController.js'
import validateRequest from '../middleware/validateRequest.js'
import { createUserRules, updateUserRules, objectIdParam } from '../middleware/validators.js'

const router = Router()
router.post('/', createUserRules, validateRequest, createUser)
router.get('/:id', objectIdParam(), validateRequest, getUser)
router.put('/:id', updateUserRules, validateRequest, updateUser)
export default router
