import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { createApp } from '../server.js'
import { connectDatabase, disconnectDatabase } from '../config/db.js'
import User from '../models/User.js'
import ChatSession from '../models/ChatSession.js'
import { verifySessionToken } from '../utils/tokenUtils.js'

let server
let baseUrl
let databaseConnected = false
const createdUserIds = []

before(async () => {
  databaseConnected = await connectDatabase()
  server = createApp().listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}/api`
})

after(async () => {
  if (createdUserIds.length) {
    await ChatSession.deleteMany({ userId: { $in: createdUserIds } })
    await User.deleteMany({ _id: { $in: createdUserIds } })
  }
  if (server) await new Promise((resolve) => server.close(resolve))
  await disconnectDatabase()
})

function cookieJar(setCookies = []) {
  return new Map(setCookies.map((header) => {
    const [pair] = header.split(';')
    const separator = pair.indexOf('=')
    return [pair.slice(0, separator), pair.slice(separator + 1)]
  }))
}

function cookieHeader(cookies) {
  return [...cookies.entries()].map(([key, value]) => `${key}=${value}`).join('; ')
}

async function request(path, { method = 'GET', body, cookies = new Map(), csrfToken } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(cookies.size ? { cookie: cookieHeader(cookies) } : {}),
      ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const setCookies = response.headers.getSetCookie?.() || []
  const responseBody = await response.json()
  return { status: response.status, body: responseBody, cookies: cookieJar(setCookies), setCookies }
}

test('real-user authentication, cookie security, and profile isolation', async (t) => {
  if (!databaseConnected) {
    t.diagnostic('MongoDB is unavailable; authentication integration checks were skipped.')
    return
  }

  const email = `auth-${Date.now()}@example.test`
  const password = 'StrongPass123!'
  const registration = await request('/auth/register', {
    method: 'POST',
    body: { name: 'Authentication Test User', email, password, confirmPassword: password },
  })
  assert.equal(registration.status, 201)
  assert.equal(registration.body.data.email, email)
  assert.equal('passwordHash' in registration.body.data, false)
  assert.ok(registration.body.csrfToken)
  assert.ok(registration.setCookies.some((header) => header.includes('prepmate_session=') && header.includes('HttpOnly') && header.includes('SameSite=Strict')))
  assert.ok(registration.setCookies.some((header) => header.includes('prepmate_csrf=') && header.includes('Max-Age=3600')))

  const userId = String(registration.body.data._id)
  createdUserIds.push(userId)
  const stored = await User.findById(userId).select('+passwordHash')
  assert.ok(stored.passwordHash)
  assert.notEqual(stored.passwordHash, password)
  assert.equal(await bcrypt.compare(password, stored.passwordHash), true)

  const duplicate = await request('/auth/register', {
    method: 'POST',
    body: { name: 'Duplicate User', email: email.toUpperCase(), password, confirmPassword: password },
  })
  assert.equal(duplicate.status, 409)
  assert.equal((await request('/auth/register', {
    method: 'POST',
    body: { name: 'Bad Email', email: 'not-an-email', password, confirmPassword: password },
  })).status, 400)

  const invalidLogin = await request('/auth/login', {
    method: 'POST',
    body: { email, password: 'WrongPassword123!' },
  })
  assert.equal(invalidLogin.status, 401)

  const login = await request('/auth/login', {
    method: 'POST',
    body: { email, password },
  })
  assert.equal(login.status, 200)
  assert.equal(login.body.data._id, userId)
  assert.equal(login.cookies.has('prepmate_session'), true)

  const conversation = await request('/agent/sessions', {
    method: 'POST',
    body: { userId },
    cookies: login.cookies,
    csrfToken: login.body.csrfToken,
  })
  assert.equal(conversation.status, 201)
  assert.equal(conversation.body.data.userId, userId)

  const me = await request('/auth/me', { cookies: login.cookies })
  assert.equal(me.status, 200)
  assert.equal(me.body.data._id, userId)

  assert.equal((await request(`/users/${userId}`)).status, 401)

  const secondEmail = `auth-second-${Date.now()}@example.test`
  const secondRegistration = await request('/auth/register', {
    method: 'POST',
    body: { name: 'Second Authentication User', email: secondEmail, password, confirmPassword: password },
  })
  assert.equal(secondRegistration.status, 201)
  createdUserIds.push(String(secondRegistration.body.data._id))
  assert.equal((await request(`/users/${secondRegistration.body.data._id}`, { cookies: login.cookies })).status, 404)

  const expiredToken = jwt.sign(
    { ver: 0 },
    process.env.JWT_SECRET,
    { subject: userId, expiresIn: -1, issuer: 'prepmate-ai', audience: 'prepmate-web' },
  )
  assert.throws(() => verifySessionToken(expiredToken))

  const logout = await request('/auth/logout', {
    method: 'POST',
    cookies: login.cookies,
    csrfToken: login.body.csrfToken,
  })
  assert.equal(logout.status, 200)
  assert.equal((await request('/auth/me', { cookies: login.cookies })).status, 401)
})
