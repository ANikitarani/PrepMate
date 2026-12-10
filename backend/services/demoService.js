import User from '../models/User.js'
import LearningPlan from '../models/LearningPlan.js'
import StudyTask from '../models/StudyTask.js'
import AgentMemory from '../models/AgentMemory.js'
import ChatSession from '../models/ChatSession.js'
import Feedback from '../models/Feedback.js'
import AgentActionLog from '../models/AgentActionLog.js'
import SafetyEvent from '../models/SafetyEvent.js'
import AgentMemoryEvent from '../models/AgentMemoryEvent.js'
import { captureFeedbackMemory } from './memoryService.js'

const demoEmail = 'anika.demo@prepmate.example'
const taskSeed = [
  ['Master the two-pointer pattern', 'Review the pattern, then solve two array problems without hints.', 'Data Structures', 'Medium', 'High', 35, 'completed'],
  ['Tell your project story', 'Practice a concise STAR response about a challenge you solved.', 'Behavioral', 'Easy', 'High', 20, 'pending'],
  ['SQL joins quick practice', 'Work through inner, left, and self join interview examples.', 'Databases', 'Medium', 'Medium', 30, 'pending'],
  ['Big O complexity review', 'Compare time and space complexity across common operations.', 'Data Structures', 'Hard', 'Medium', 40, 'pending'],
  ['Explain REST API design', 'Sketch endpoints and discuss status codes for a small service.', 'System Design', 'Medium', 'Low', 25, 'completed'],
  ['Aptitude: ratios and proportions', 'Complete a short timed set and review your working.', 'Aptitude', 'Easy', 'Low', 20, 'pending'],
]
const sessionSeed = [
  ['Arrays', 'Interview fundamentals', 'You explain your thinking clearly. Pause to check edge cases before coding.', 'Practice two-pointer problems and prepare one project story.', 3],
  ['SQL joins', 'Behavioral practice', 'Strong examples. Keep answers focused on your personal contribution.', 'Review join types and quantify your project impact.', 4],
  ['Complexity', 'Aptitude', 'Good pace on aptitude. Big O explanations need more precision.', 'Compare common data structure operation costs.', 2],
  ['REST APIs', 'Trees', 'You are getting more structured in both technical and behavioral answers.', 'Continue with tree traversal and API trade-offs.', 5],
  ['Mock interview', 'System design', 'Noticeable improvement in confidence and answer structure since Session 1.', 'Keep building system design fundamentals and do a timed mock.', 6],
]

async function upsert(Model, filter, values) {
  return Model.findOneAndUpdate(filter, { $setOnInsert: values }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true })
}

export async function initializeDemoWorkspace() {
  const user = await upsert(User, { email: demoEmail, isDemo: true }, {
    name: 'Anika Rao', email: demoEmail, learningGoal: 'Software Engineer · Product teams',
    currentSkillLevel: 'intermediate', dailyStudyGoal: 90, isDemo: true,
  })
  const plan = await upsert(LearningPlan, { userId: user._id, title: 'Software Engineer placement preparation' }, {
    userId: user._id, title: 'Software Engineer placement preparation',
    description: 'A focused roadmap across technical fundamentals, communication, and interview practice.',
    targetRole: 'Software Engineer', startDate: new Date('2026-11-01T00:00:00.000Z'),
    targetDate: new Date('2027-03-01T00:00:00.000Z'), status: 'active',
  })

  await Promise.all(taskSeed.map(([title, description, topic, difficulty, priority, estimatedDuration, status]) => upsert(
    StudyTask, { userId: user._id, learningPlanId: plan._id, title },
    { userId: user._id, learningPlanId: plan._id, title, description, topic, difficulty, priority, estimatedDuration, status, completedAt: status === 'completed' ? new Date('2026-11-08T12:00:00.000Z') : null },
  )))

  const latestMemoryClear = await AgentMemoryEvent.findOne({ userId: user._id, operation: 'deleted' }).sort({ createdAt: -1 }).lean()
  const memory = latestMemoryClear
    ? await AgentMemory.findOne({ userId: user._id })
    : await upsert(AgentMemory, { userId: user._id }, {
    userId: user._id, learningGoal: 'Targeting product-focused entry-level roles by March 2027.', currentSkillLevel: 'intermediate',
    strongTopics: ['Behavioral interviews'], weakTopics: ['System design foundations'],
    preferredLearningStyle: 'examples_first', completedTopics: ['Arrays', 'REST APIs'],
    learningPreferences: ['Short worked examples before deeper explanations', '20–35 minute study blocks'],
  })
  if (!latestMemoryClear) await upsert(AgentMemoryEvent, { userId: user._id, operation: 'created', summary: 'Initialized the synthetic demo learning memory.' }, {
    userId: user._id, operation: 'created', source: 'demo', changedFields: ['learningGoal', 'currentSkillLevel', 'strongTopics', 'weakTopics', 'learningPreferences'], summary: 'Initialized the synthetic demo learning memory.',
  })

  const createdSessions = await Promise.all(sessionSeed.map(async ([topicOne, topicTwo, feedbackText, recommendation, completed]) => upsert(
    ChatSession, { userId: user._id, sessionNumber: sessionSeed.findIndex((item) => item[0] === topicOne) + 1 },
    { userId: user._id, sessionNumber: sessionSeed.findIndex((item) => item[0] === topicOne) + 1,
      title: `Placement practice · ${topicOne}`, topicsCovered: [topicOne, topicTwo], status: 'completed',
      messages: [{ role: 'assistant', content: feedbackText }, { role: 'assistant', content: recommendation }],
      tasksCompleted: completed },
  )))

  const feedback = await upsert(Feedback, { userId: user._id, sessionId: createdSessions[4]._id }, {
    userId: user._id, sessionId: createdSessions[4]._id, rating: 4, usefulness: 5,
    difficultTopics: ['System design'], difficultyLevel: 'about_right',
    suggestions: sessionSeed[4][2],
  })
  await captureFeedbackMemory(user._id, feedback)

  const logSeed = [
    ['Generated a focused study plan', 'Plan builder', 'Target role and weekly schedule', 'Created a 5-day plan based on the demo profile.', 'completed'],
    ['Reviewed DSA practice results', 'Progress analyzer', 'Recent array practice', 'Identified trees as a useful next practice area.', 'completed'],
    ['Saved a learning preference', 'Memory manager', 'Examples-first preference', 'Added a preference for short worked examples.', 'completed'],
    ['Prepared mock interview prompts', 'Interview coach', 'Software Engineer role', 'Prepared six synthetic interview prompts.', 'in_review'],
  ]
  const logs = await Promise.all(logSeed.map(([action, toolName, inputSummary, resultSummary, status]) => upsert(
    AgentActionLog, { userId: user._id, action, toolName },
    { userId: user._id, action, toolName, inputSummary, resultSummary, status },
  )))

  const safetyEvent = await upsert(SafetyEvent, { userId: user._id, eventType: 'demo_safety_notice' }, {
    userId: user._id, eventType: 'demo_safety_notice',
    description: 'This workspace contains synthetic demo content only. No personal study data is stored in this sample event.',
    status: 'resolved',
  })

  const tasks = await StudyTask.find({ userId: user._id, learningPlanId: plan._id }).sort({ createdAt: 1 })
  const sessions = await ChatSession.find({ userId: user._id }).sort({ sessionNumber: 1 })
  return { user, plan, tasks, memory, sessions, feedback: [feedback], logs, safetyEvents: [safetyEvent] }
}

export async function resetDemoWorkspace() {
  const demoUsers = await User.find({ isDemo: true }).select('_id').lean()
  const userIds = demoUsers.map(({ _id }) => _id)
  if (!userIds.length) return { deletedUsers: 0, deletedRecords: 0 }
  const filters = { userId: { $in: userIds } }
  const models = [LearningPlan, StudyTask, AgentMemory, AgentMemoryEvent, ChatSession, Feedback, AgentActionLog, SafetyEvent]
  const results = await Promise.all(models.map((Model) => Model.deleteMany(filters)))
  const users = await User.deleteMany({ _id: { $in: userIds }, isDemo: true })
  return { deletedUsers: users.deletedCount, deletedRecords: results.reduce((sum, result) => sum + result.deletedCount, 0) }
}
