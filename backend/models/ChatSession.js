import mongoose from 'mongoose'

const messageSchema = new mongoose.Schema({
  role: { type: String, enum: ['user', 'assistant', 'system'], required: true },
  content: { type: String, required: true, trim: true, maxlength: 10000 },
  createdAt: { type: Date, default: Date.now },
}, { _id: false })

const chatSessionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  sessionNumber: { type: Number, required: true, min: 1 },
  title: { type: String, trim: true, maxlength: 160, default: 'Study session' },
  messages: { type: [messageSchema], default: [] },
  topicsCovered: { type: [{ type: String, trim: true, maxlength: 100 }], default: [] },
  tasksCompleted: { type: Number, min: 0, default: 0 },
  status: { type: String, enum: ['active', 'completed', 'paused'], default: 'active' },
}, { timestamps: true })

chatSessionSchema.index({ userId: 1, sessionNumber: 1 }, { unique: true })
chatSessionSchema.index({ userId: 1, createdAt: -1 })

export default mongoose.models.ChatSession || mongoose.model('ChatSession', chatSessionSchema)
