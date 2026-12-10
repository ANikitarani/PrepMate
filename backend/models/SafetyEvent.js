import mongoose from 'mongoose'

const safetyEventSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  eventType: { type: String, required: true, trim: true, maxlength: 100 },
  description: { type: String, required: true, trim: true, maxlength: 1200 },
  status: { type: String, enum: ['open', 'resolved', 'dismissed'], default: 'open' },
  dataOrigin: { type: String, enum: ['user', 'synthetic_demo'], default: 'user', index: true },
  timestamp: { type: Date, default: Date.now, index: true },
}, { timestamps: true })

safetyEventSchema.index({ userId: 1, timestamp: -1 })
safetyEventSchema.index({ userId: 1, eventType: 1, timestamp: -1 })

export default mongoose.models.SafetyEvent || mongoose.model('SafetyEvent', safetyEventSchema)
