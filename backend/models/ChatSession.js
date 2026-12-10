import mongoose from 'mongoose'

const messageSchema = new mongoose.Schema({
  role: { type: String, enum: ['user', 'assistant', 'system'], required: true },
  content: { type: String, required: true, trim: true, maxlength: 10000 },
  createdAt: { type: Date, default: Date.now },
}, { _id: false })

const agentStateSchema = new mongoose.Schema({
  goal: { type: String, trim: true, maxlength: 500, default: '' },
  targetRole: { type: String, trim: true, maxlength: 120, default: '' },
  skillLevel: { type: String, enum: ['beginner', 'intermediate', 'advanced', ''], default: '' },
  dailyStudyMinutes: { type: Number, min: 0, max: 600, default: null },
  pendingClarification: { type: String, enum: ['targetRole', 'skillLevel', 'dailyStudyMinutes', ''], default: '' },
  lastExecutionMode: { type: String, enum: ['ollama', 'deterministic', ''], default: '' },
}, { _id: false })

const chatSessionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  sessionNumber: { type: Number, required: true, min: 1 },
  title: { type: String, trim: true, maxlength: 160, default: 'Study session' },
  messages: { type: [messageSchema], default: [] },
  topicsCovered: { type: [{ type: String, trim: true, maxlength: 100 }], default: [] },
  tasksCompleted: { type: Number, min: 0, default: 0 },
  dataOrigin: { type: String, enum: ['user', 'synthetic_demo'], default: 'user', index: true },
  learningSnapshot: {
    learningGoal: { type: String, maxlength: 500, default: '' },
    currentSkillLevel: { type: String, maxlength: 30, default: '' },
    weakTopics: { type: [{ type: String, maxlength: 100 }], default: [] },
    recommendations: { type: [{ type: String, maxlength: 180 }], default: [] },
    planTitle: { type: String, maxlength: 160, default: '' },
    completedTaskCount: { type: Number, min: 0, default: 0 },
    pendingTaskCount: { type: Number, min: 0, default: 0 },
  },
  agentState: { type: agentStateSchema, default: () => ({}) },
  agentEnabled: { type: Boolean, default: false, index: true },
  status: { type: String, enum: ['active', 'completed', 'paused'], default: 'active' },
}, { timestamps: true })

chatSessionSchema.index({ userId: 1, sessionNumber: 1 }, { unique: true })
chatSessionSchema.index({ userId: 1, createdAt: -1 })

export default mongoose.models.ChatSession || mongoose.model('ChatSession', chatSessionSchema)
