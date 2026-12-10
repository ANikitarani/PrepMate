import mongoose from 'mongoose'

let state = 'disconnected'
let lastError = null
let intentionalDisconnect = false

mongoose.connection.on('connected', () => {
  state = 'connected'
  lastError = null
  console.log('MongoDB connection established.')
})

mongoose.connection.on('disconnected', () => {
  state = 'disconnected'
  if (!intentionalDisconnect) console.warn('MongoDB connection lost. Mongoose will attempt to reconnect.')
})

mongoose.connection.on('error', (error) => {
  lastError = error.code || error.name || 'connection_error'
  console.error(`MongoDB connection error (${lastError}).`)
})

export function getDatabaseStatus() {
  const readyState = mongoose.connection.readyState
  const status = ['disconnected', 'connected', 'connecting', 'disconnecting'][readyState] || state
  return { status, connected: readyState === 1, error: lastError }
}

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI
  if (!uri) {
    state = 'disconnected'
    lastError = 'MONGODB_URI is not configured'
    console.error('MongoDB connection skipped: MONGODB_URI is not configured.')
    return false
  }

  intentionalDisconnect = false
  if (mongoose.connection.readyState === 1) return true
  state = 'connecting'
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 7000 })
    return true
  } catch (error) {
    state = 'disconnected'
    lastError = error.code || error.name || 'connection_error'
    console.error(`MongoDB connection failed (${lastError}). Check MONGODB_URI and database network access.`)
    return false
  }
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    intentionalDisconnect = true
    await mongoose.disconnect()
    state = 'disconnected'
  }
}
