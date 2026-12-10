import { Router } from 'express'
import { createPlan, deletePlan, getPlans, updatePlan } from '../controllers/plansController.js'
import validateRequest from '../middleware/validateRequest.js'
import { createPlanRules, idParamRules, updatePlanRules, userIdParamRules } from '../middleware/validators.js'

const router = Router()
router.post('/', createPlanRules, validateRequest, createPlan)
router.get('/:userId', userIdParamRules, validateRequest, getPlans)
router.put('/:id', updatePlanRules, validateRequest, updatePlan)
router.delete('/:id', idParamRules, validateRequest, deletePlan)
export default router
