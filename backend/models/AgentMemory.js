import mongoose from 'mongoose'

const feedbackMemorySchema = new mongoose.Schema({
  sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'ChatSession' },
  dataOrigin: { type: String, enum: ['user', 'synthetic_demo'], default: 'user' },
  rating: { type: Number, min: 1, max: 5 },
  usefulness: { type: Number, min: 1, max: 5 },
  difficultTopics: { type: [{ type: String, trim: true, maxlength: 100 }], default: [] },
  difficultyLevel: { type: String, enum: ['too_easy', 'about_right', 'too_hard'] },
  suggestion: { type: String, trim: true, maxlength: 300, default: '' },
  createdAt: { type: Date, default: Date.now },
}, { _id: false })

const recommendationMemorySchema = new mongoose.Schema({
  taskTitle: { type: String, trim: true, maxlength: 180, required: true },
  topic: { type: String, trim: true, maxlength: 100, default: '' },
  reason: { type: String, trim: true, maxlength: 300, default: '' },
  createdAt: { type: Date, default: Date.now },
}, { _id: false })

const observationSchema = new mongoose.Schema({
  topic: { type: String, trim: true, maxlength: 100, default: '' },
  observation: { type: String, trim: true, maxlength: 500, required: true },
  source: { type: String, enum: ['agent', 'user', 'feedback', 'task'], default: 'agent' },
  createdAt: { type: Date, default: Date.now },
}, { _id: false })

const agentMemorySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  learningGoal: { type: String, trim: true, maxlength: 500, default: '' },
  currentSkillLevel: { type: String, enum: ['beginner', 'intermediate', 'advanced', ''], default: '' },
  strongTopics: { type: [{ type: String, trim: true, maxlength: 100 }], default: [] },
  weakTopics: { type: [{ type: String, trim: true, maxlength: 100 }], default: [] },
  preferredLearningStyle: { type: String, enum: ['examples_first', 'visual', 'reading', 'practice_first', 'mixed'], default: 'mixed' },
  completedTopics: { type: [{ type: String, trim: true, maxlength: 100 }], default: [] },
  learningPreferences: { type: [{ type: String, trim: true, maxlength: 300 }], default: [] },
  previousFeedback: { type: [feedbackMemorySchema], default: [] },
  previousRecommendations: { type: [recommendationMemorySchema], default: [] },
  observations: { type: [observationSchema], default: [] },
  lastUpdatedAt: { type: Date, default: Date.now },
}, { timestamps: true })

export default mongoose.models.AgentMemory || mongoose.model('AgentMemory', agentMemorySchema)
