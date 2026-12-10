import mongoose from 'mongoose'

const agentActionLogSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  action: { type: String, required: true, trim: true, maxlength: 200 },
  toolName: { type: String, required: true, trim: true, maxlength: 100 },
  inputSummary: { type: String, trim: true, maxlength: 1000, default: '' },
  resultSummary: { type: String, trim: true, maxlength: 1200, default: '' },
  status: { type: String, enum: ['completed', 'in_review', 'failed'], default: 'completed' },
  timestamp: { type: Date, default: Date.now, index: true },
}, { timestamps: true })

agentActionLogSchema.index({ userId: 1, timestamp: -1 })
agentActionLogSchema.index({ userId: 1, action: 1, toolName: 1 }, { unique: true })

export default mongoose.models.AgentActionLog || mongoose.model('AgentActionLog', agentActionLogSchema)
