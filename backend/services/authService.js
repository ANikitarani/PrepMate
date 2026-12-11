import { randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'
import User from '../models/User.js'
import ApiError from '../utils/ApiError.js'
import { CSRF_COOKIE, SESSION_COOKIE, clearSessionCookies, csrfCookieOptions, sessionCookieOptions, signSessionToken } from '../utils/tokenUtils.js'

export function safeUser(user) {
  const value = user?.toObject ? user.toObject() : { ...user }
  delete value.passwordHash
  delete value.tokenVersion
  delete value.isDemo
  return value
}

export async function registerUser({ name, email, password }) {
  const normalizedEmail = email.trim().toLowerCase()
  if (await User.exists({ email: normalizedEmail })) throw new ApiError(409, 'An account with this email already exists.')
  const passwordHash = await bcrypt.hash(password, 12)
  const user = await User.create({ name: name.trim(), email: normalizedEmail, passwordHash, isDemo: false })
  return user
}

export async function verifyCredentials(email, password) {
  const user = await User.findOne({ email: email.trim().toLowerCase(), isDemo: { $ne: true } }).select('+passwordHash +tokenVersion')
  const passwordHash = user?.passwordHash || '$2a$12$3euPcmQFCiblsZeveyWfSObb1e/AcgYm3z8S9M7hJjNFo9aSE4V7K'
  const valid = await bcrypt.compare(password, passwordHash)
  if (!user || !valid) throw new ApiError(401, 'Email or password is incorrect.')
  return user
}

export function establishSession(res, user) {
  const csrfToken = randomBytes(32).toString('hex')
  res.cookie(SESSION_COOKIE, signSessionToken(user), sessionCookieOptions())
  res.cookie(CSRF_COOKIE, csrfToken, csrfCookieOptions())
  return csrfToken
}

export async function invalidateSessions(user) {
  user.tokenVersion = (user.tokenVersion || 0) + 1
  await user.save()
}

export function clearSession(res) {
  clearSessionCookies(res)
}

export { CSRF_COOKIE, SESSION_COOKIE }
