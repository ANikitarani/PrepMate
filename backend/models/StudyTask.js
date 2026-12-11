import mongoose from 'mongoose'

const studyTaskSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  learningPlanId: { type: mongoose.Schema.Types.ObjectId, ref: 'LearningPlan', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 180 },
  description: { type: String, trim: true, maxlength: 1200, default: '' },
  topic: { type: String, required: true, trim: true, maxlength: 100 },
  difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], default: 'Medium' },
  priority: { type: String, enum: ['Low', 'Medium', 'High'], default: 'Medium' },
  estimatedDuration: { type: Number, min: 5, max: 600, default: 30 },
  status: { type: String, enum: ['pending', 'in_progress', 'completed'], default: 'pending', index: true },
  completedAt: { type: Date, default: null },
  dataOrigin: { type: String, enum: ['user', 'synthetic_demo'], default: 'user', index: true },
}, { timestamps: true })

studyTaskSchema.index({ userId: 1, status: 1, createdAt: -1 })
studyTaskSchema.index({ userId: 1, learningPlanId: 1, title: 1 }, { unique: true })

export default mongoose.models.StudyTask || mongoose.model('StudyTask', studyTaskSchema)
