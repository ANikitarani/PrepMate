import dotenv from 'dotenv'
import cors from 'cors'
import express from 'express'
import cookieParser from 'cookie-parser'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { connectDatabase, disconnectDatabase } from './config/db.js'
import { errorHandler, notFound } from './middleware/errorHandler.js'
import ApiError from './utils/ApiError.js'
import apiRoutes from './routes/apiRoutes.js'

dotenv.config({ path: fileURLToPath(new URL('./.env', import.meta.url)), quiet: true })

export function createApp() {
  const app = express()
  const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((origin) => origin.trim()).filter(Boolean)

  app.disable('x-powered-by')
  app.use(cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true)
      return callback(new ApiError(403, 'This origin is not allowed to access the API.'))
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
    credentials: true,
  }))
  app.use(express.json({ limit: '100kb' }))
  app.use(cookieParser())
  app.use('/api', apiRoutes)
  app.use(notFound)
  app.use(errorHandler)
  return app
}

export async function startServer() {
  const app = createApp()
  const port = Number(process.env.PORT) || 5000
  const server = app.listen(port, () => {
    console.log(`PrepMate AI API listening on port ${port}`)
    void connectDatabase()
  })

  const shutdown = () => {
    server.close(async () => {
      await disconnectDatabase().catch(() => {})
      process.exit(0)
    })
  }
  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)
  return server
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  void startServer()
}
