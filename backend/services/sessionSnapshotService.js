import AgentMemory from '../models/AgentMemory.js'
import LearningPlan from '../models/LearningPlan.js'
import User from '../models/User.js'
import StudyTask from '../models/StudyTask.js'

export async function buildLearningSnapshot(userId) {
  const [user, memory, plan, completedTaskCount, totalTaskCount] = await Promise.all([
    User.findOne({ _id: userId, isDemo: { $ne: true } }).select('learningGoal currentSkillLevel').lean(),
    AgentMemory.findOne({ userId }).select('learningGoal currentSkillLevel weakTopics previousRecommendations').lean(),
    LearningPlan.findOne({ userId, status: 'active' }).sort({ updatedAt: -1 }).select('title').lean(),
    StudyTask.countDocuments({ userId, status: 'completed' }),
    StudyTask.countDocuments({ userId }),
  ])
  const recommendations = (memory?.previousRecommendations || []).slice(-3).map((item) => item.taskTitle).filter(Boolean)
  return {
    learningGoal: memory?.learningGoal || user?.learningGoal || '',
    currentSkillLevel: memory?.currentSkillLevel || user?.currentSkillLevel || '',
    weakTopics: memory?.weakTopics || [], recommendations, planTitle: plan?.title || '',
    completedTaskCount, pendingTaskCount: totalTaskCount - completedTaskCount,
  }
}
