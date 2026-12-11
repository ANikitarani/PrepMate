import mongoose from 'mongoose'

const learningPlanSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  description: { type: String, trim: true, maxlength: 1200, default: '' },
  targetRole: { type: String, trim: true, maxlength: 120, default: '' },
  startDate: { type: Date, default: Date.now },
  targetDate: { type: Date },
  status: { type: String, enum: ['active', 'paused', 'completed', 'archived'], default: 'active', index: true },
  dataOrigin: { type: String, enum: ['user', 'synthetic_demo'], default: 'user', index: true },
}, { timestamps: true })

learningPlanSchema.index({ userId: 1, status: 1, targetDate: 1 })
learningPlanSchema.index({ userId: 1, title: 1 }, { unique: true })

export default mongoose.models.LearningPlan || mongoose.model('LearningPlan', learningPlanSchema)
