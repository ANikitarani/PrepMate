import mongoose from 'mongoose'

const agentMemorySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  learningGoal: { type: String, trim: true, maxlength: 500, default: '' },
  strongTopics: { type: [{ type: String, trim: true, maxlength: 100 }], default: [] },
  weakTopics: { type: [{ type: String, trim: true, maxlength: 100 }], default: [] },
  preferredLearningStyle: { type: String, enum: ['examples_first', 'visual', 'reading', 'practice_first', 'mixed'], default: 'mixed' },
  completedTopics: { type: [{ type: String, trim: true, maxlength: 100 }], default: [] },
  learningPreferences: { type: [{ type: String, trim: true, maxlength: 300 }], default: [] },
}, { timestamps: true })

export default mongoose.models.AgentMemory || mongoose.model('AgentMemory', agentMemorySchema)
