import mongoose from 'mongoose'

const feedbackSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'ChatSession', required: true },
  rating: { type: Number, min: 1, max: 5, required: true },
  usefulness: { type: Number, min: 1, max: 5, required: true },
  difficultTopics: { type: [{ type: String, trim: true, maxlength: 100 }], default: [] },
  difficultyLevel: { type: String, enum: ['too_easy', 'about_right', 'too_hard'], default: 'about_right' },
  suggestions: { type: String, trim: true, maxlength: 1200, default: '' },
  dataOrigin: { type: String, enum: ['user', 'synthetic_demo'], default: 'user', index: true },
}, { timestamps: true })

feedbackSchema.index({ userId: 1, createdAt: -1 })
feedbackSchema.index({ userId: 1, sessionId: 1 }, { unique: true })

export default mongoose.models.Feedback || mongoose.model('Feedback', feedbackSchema)
