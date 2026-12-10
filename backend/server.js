import 'dotenv/config'
import cors from 'cors'
import express from 'express'
import { connectDatabase } from './config/db.js'
import { errorHandler, notFound } from './middleware/errorHandler.js'
import apiRoutes from './routes/apiRoutes.js'

const app = express()
const port = Number(process.env.PORT) || 5000

app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }))
app.use(express.json())
app.use('/api', apiRoutes)
app.use(notFound)
app.use(errorHandler)

const server = app.listen(port, () => {
  console.log(`PrepMate AI API listening on port ${port}`)
  void connectDatabase()
})

function shutdown() {
  server.close(() => process.exit(0))
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)

export default app
