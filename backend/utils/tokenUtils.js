import jwt from 'jsonwebtoken'
import ApiError from './ApiError.js'

export const SESSION_COOKIE = 'prepmate_session'
export const CSRF_COOKIE = 'prepmate_csrf'
export const SESSION_MAX_AGE_MS = 60 * 60 * 1000

export function jwtSecret() {
  const secret = process.env.JWT_SECRET
  if (!secret || secret.length < 32) throw new ApiError(500, 'Authentication is not configured. Set a 32-character JWT_SECRET.')
  return secret
}

export function signSessionToken(user) {
  return jwt.sign({ ver: user.tokenVersion || 0 }, jwtSecret(), { subject: String(user._id), expiresIn: '1h', issuer: 'prepmate-ai', audience: 'prepmate-web' })
}

export function verifySessionToken(token) {
  return jwt.verify(token, jwtSecret(), { issuer: 'prepmate-ai', audience: 'prepmate-web' })
}

export function sessionCookieOptions() {
  return { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: SESSION_MAX_AGE_MS }
}

export function csrfCookieOptions() {
  return { httpOnly: false, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: SESSION_MAX_AGE_MS }
}

export function clearSessionCookies(res) {
  const options = { secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/' }
  res.clearCookie(SESSION_COOKIE, { ...options, httpOnly: true })
  res.clearCookie(CSRF_COOKIE, options)
}
