import { body } from 'express-validator'
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { authenticate } from '../middleware/authMiddleware.js'
import { requireCsrf } from '../middleware/csrfMiddleware.js'
import validateRequest from '../middleware/validateRequest.js'
import asyncHandler from '../utils/asyncHandler.js'
import { clearSession, establishSession, invalidateSessions, safeUser, verifyCredentials, registerUser } from '../services/authService.js'
import ApiError from '../utils/ApiError.js'

const router = Router()
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: 'draft-8', legacyHeaders: false, message: { success: false, message: 'Too many login attempts. Try again in 15 minutes.' } })
const registrationRules = [body('name').isString().trim().isLength({ min: 2, max: 100 }), body('email').isEmail().normalizeEmail().isLength({ max: 254 }), body('password').isString().isLength({ min: 8, max: 128 }), body('confirmPassword').custom((value, { req }) => value === req.body.password).withMessage('Passwords do not match.')]
const loginRules = [body('email').isEmail().normalizeEmail().isLength({ max: 254 }), body('password').isString().isLength({ min: 1, max: 128 })]

router.post('/register', registrationRules, validateRequest, asyncHandler(async (req, res) => {
  const user = await registerUser(req.body)
  const csrfToken = establishSession(res, user)
  return res.status(201).json({ success: true, data: safeUser(user), csrfToken, message: 'Your account is ready.' })
}))

router.post('/login', loginLimiter, loginRules, validateRequest, asyncHandler(async (req, res) => {
  const user = await verifyCredentials(req.body.email, req.body.password)
  const csrfToken = establishSession(res, user)
  return res.json({ success: true, data: safeUser(user), csrfToken })
}))

router.get('/me', authenticate, (req, res) => res.json({ success: true, data: safeUser(req.authUser), csrfToken: req.cookies?.prepmate_csrf || '' }))
router.post('/logout', authenticate, requireCsrf, asyncHandler(async (req, res) => {
  await invalidateSessions(req.authUser)
  clearSession(res)
  return res.json({ success: true, message: 'You have been logged out.' })
}))

export default router
