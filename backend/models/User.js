import mongoose from 'mongoose'

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
  passwordHash: { type: String, select: false, required: function () { return !this.isDemo } },
  tokenVersion: { type: Number, default: 0, select: false },
  profileImage: { type: String, trim: true, maxlength: 2048, default: '' },
  learningGoal: { type: String, trim: true, maxlength: 500, default: '' },
  currentSkillLevel: { type: String, enum: ['beginner', 'intermediate', 'advanced'], default: 'beginner' },
  dailyStudyGoal: { type: Number, min: 15, max: 600, default: 90 },
  // Legacy demo records remain isolated and cannot authenticate.
  isDemo: { type: Boolean, default: false, index: true },
}, { timestamps: true })

userSchema.index({ email: 1 }, { unique: true })

export default mongoose.models.User || mongoose.model('User', userSchema)
