import mongoose from 'mongoose'

const agentMemoryEventSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  operation: { type: String, enum: ['created', 'updated', 'deleted'], required: true },
  source: { type: String, enum: ['user', 'agent', 'feedback', 'task', 'demo'], default: 'user' },
  dataOrigin: { type: String, enum: ['user', 'synthetic_demo'], default: 'user', index: true },
  changedFields: { type: [{ type: String, trim: true, maxlength: 60 }], default: [] },
  summary: { type: String, trim: true, maxlength: 300, required: true },
  createdAt: { type: Date, default: Date.now, index: true },
}, { timestamps: false })

agentMemoryEventSchema.index({ userId: 1, createdAt: -1 })

export default mongoose.models.AgentMemoryEvent || mongoose.model('AgentMemoryEvent', agentMemoryEventSchema)
