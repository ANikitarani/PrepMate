import mongoose from 'mongoose'

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
  profileImage: { type: String, trim: true, maxlength: 2048, default: '' },
  learningGoal: { type: String, trim: true, maxlength: 500, default: '' },
  currentSkillLevel: { type: String, enum: ['beginner', 'intermediate', 'advanced'], default: 'beginner' },
  dailyStudyGoal: { type: Number, min: 15, max: 600, default: 90 },
  isDemo: { type: Boolean, default: true, index: true },
}, { timestamps: true })

userSchema.index({ email: 1 }, { unique: true })

export default mongoose.models.User || mongoose.model('User', userSchema)
