import User from '../models/User.js'
import LearningPlan from '../models/LearningPlan.js'
import StudyTask from '../models/StudyTask.js'
import AgentMemory from '../models/AgentMemory.js'
import ChatSession from '../models/ChatSession.js'
import Feedback from '../models/Feedback.js'
import AgentActionLog from '../models/AgentActionLog.js'
import SafetyEvent from '../models/SafetyEvent.js'
import AgentMemoryEvent from '../models/AgentMemoryEvent.js'
import { captureFeedbackMemory, updateAgentMemory } from './memoryService.js'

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
    targetDate: new Date('2027-03-01T00:00:00.000Z'), status: 'active', dataOrigin: 'synthetic_demo',
  })
  await LearningPlan.updateOne({ _id: plan._id }, { $set: { dataOrigin: 'synthetic_demo' } })

  const seededTasks = await Promise.all(taskSeed.map(([title, description, topic, difficulty, priority, estimatedDuration, status]) => upsert(
    StudyTask, { userId: user._id, learningPlanId: plan._id, title },
    { userId: user._id, learningPlanId: plan._id, title, description, topic, difficulty, priority, estimatedDuration, status, dataOrigin: 'synthetic_demo', completedAt: status === 'completed' ? new Date('2026-11-08T12:00:00.000Z') : null },
  )))
  await StudyTask.updateMany({ _id: { $in: seededTasks.map((item) => item._id) } }, { $set: { dataOrigin: 'synthetic_demo' } })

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
    userId: user._id, operation: 'created', source: 'demo', dataOrigin: 'synthetic_demo', changedFields: ['learningGoal', 'currentSkillLevel', 'strongTopics', 'weakTopics', 'learningPreferences'], summary: 'Initialized the synthetic demo learning memory.',
  })

  const createdSessions = await Promise.all(sessionSeed.map(async ([topicOne, topicTwo, feedbackText, recommendation, completed]) => upsert(
    ChatSession, { userId: user._id, sessionNumber: sessionSeed.findIndex((item) => item[0] === topicOne) + 1 },
    { userId: user._id, sessionNumber: sessionSeed.findIndex((item) => item[0] === topicOne) + 1,
      title: `Placement practice · ${topicOne}`, topicsCovered: [topicOne, topicTwo], status: 'completed',
      messages: [{ role: 'assistant', content: feedbackText }, { role: 'assistant', content: recommendation }],
      tasksCompleted: completed, dataOrigin: 'synthetic_demo', learningSnapshot: {
        learningGoal: 'Prepare for a software engineering placement interview.', currentSkillLevel: 'intermediate',
        weakTopics: topicOne === 'Arrays' ? ['Arrays'] : ['System design'], recommendations: [recommendation],
        planTitle: topicOne === 'Arrays' ? 'Initial software engineering preparation plan' : 'Adapted software engineering preparation plan',
      } },
  )))
  await ChatSession.updateMany({ _id: { $in: createdSessions.map((item) => item._id) } }, { $set: { dataOrigin: 'synthetic_demo' } })

  const feedback = await upsert(Feedback, { userId: user._id, sessionId: createdSessions[4]._id }, {
    userId: user._id, sessionId: createdSessions[4]._id, rating: 4, usefulness: 5,
    difficultTopics: ['System design'], difficultyLevel: 'about_right',
    suggestions: sessionSeed[4][2], dataOrigin: 'synthetic_demo',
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
    { userId: user._id, action, toolName, inputSummary, resultSummary, status, dataOrigin: 'synthetic_demo', decisionSummary: 'Seeded synthetic demo audit record.' },
  )))

  const safetyEvent = await upsert(SafetyEvent, { userId: user._id, eventType: 'demo_safety_notice' }, {
    userId: user._id, eventType: 'demo_safety_notice',
    description: 'This workspace contains synthetic demo content only. No personal study data is stored in this sample event.',
    status: 'resolved',
  })
  await SafetyEvent.updateOne({ _id: safetyEvent._id }, { $set: { dataOrigin: 'synthetic_demo' } })

  const tasks = await StudyTask.find({ userId: user._id, learningPlanId: plan._id }).sort({ createdAt: 1 })
  const sessions = await ChatSession.find({ userId: user._id }).sort({ sessionNumber: 1 })
  return { user, plan, tasks, memory, sessions, feedback: [feedback], logs, safetyEvents: [safetyEvent] }
}

export async function loadAdaptiveDemoScenario(userId) {
  const user = await User.findOne({ _id: userId, isDemo: true })
  if (!user) throw new Error('Adaptive demo scenario is available only for a demo profile.')
  const oldSynthetic = await ChatSession.find({ userId, dataOrigin: 'synthetic_demo' }).select('_id').lean()
  const oldIds = oldSynthetic.map(({ _id }) => _id)
  if (oldIds.length) await Feedback.deleteMany({ userId, sessionId: { $in: oldIds } })
  await ChatSession.deleteMany({ userId, dataOrigin: 'synthetic_demo' })
  const currentSessions = await ChatSession.find({ userId }).select('sessionNumber').lean()
  const usedNumbers = new Set(currentSessions.map(({ sessionNumber }) => sessionNumber))
  const numbers = [1, 2, 3, 4, 5].map((number) => usedNumbers.has(number) ? Math.max(0, ...usedNumbers) + number : number)
  const history = [
    { topics: ['Arrays', 'Java fundamentals'], completed: 1, weak: ['Arrays', 'OOP'], plan: 'Initial Java placement plan', recommendations: ['Review array fundamentals', 'Try an introductory OOP exercise'], feedback: { rating: 3, usefulness: 3, difficultTopics: ['Arrays'], difficultyLevel: 'about_right', suggestions: 'I need more practice with array edge cases.' } },
    { topics: ['OOP', 'Classes'], completed: 2, weak: ['OOP'], plan: 'Java placement plan', recommendations: ['Practice inheritance and interfaces'], feedback: { rating: 3, usefulness: 2, difficultTopics: ['OOP'], difficultyLevel: 'too_hard', suggestions: 'Please break OOP into smaller examples.' } },
    { topics: ['OOP', 'Inheritance'], completed: 1, weak: ['OOP'], plan: 'Java placement plan', recommendations: ['Work through a small inheritance example'], feedback: { rating: 2, usefulness: 2, difficultTopics: ['OOP'], difficultyLevel: 'too_hard', suggestions: 'The OOP explanation is still difficult.' } },
    { topics: ['Collections', 'OOP'], completed: 2, weak: ['OOP'], plan: 'Java placement plan', recommendations: ['Continue OOP with guided examples'], feedback: { rating: 4, usefulness: 4, difficultTopics: ['OOP'], difficultyLevel: 'about_right', suggestions: 'The smaller examples helped.' } },
    { topics: ['OOP', 'Mock interview'], completed: 3, weak: ['OOP'], plan: 'Revised Java placement plan', recommendations: ['Start with a short OOP example, then progress to a medium exercise'], feedback: { rating: 4, usefulness: 5, difficultTopics: ['OOP'], difficultyLevel: 'about_right', suggestions: 'Keep the examples-first approach for OOP.' } },
  ]
  const created = []
  for (let index = 0; index < history.length; index += 1) {
    const item = history[index]
    const session = await ChatSession.create({
      userId, sessionNumber: numbers[index], title: `Synthetic adaptation demo · Session ${index + 1}`,
      topicsCovered: item.topics, tasksCompleted: item.completed, status: 'completed', dataOrigin: 'synthetic_demo',
      messages: [{ role: 'assistant', content: `Synthetic demonstration record. Session ${index + 1} recommendation: ${item.recommendations.join('; ')}.` }],
      learningSnapshot: { learningGoal: 'Prepare for Java developer placements.', currentSkillLevel: 'intermediate', weakTopics: item.weak, recommendations: item.recommendations, planTitle: item.plan },
      createdAt: new Date(Date.now() - (history.length - index) * 86400000), updatedAt: new Date(Date.now() - (history.length - index) * 86400000),
    })
    const feedback = await Feedback.create({ userId, sessionId: session._id, ...item.feedback, dataOrigin: 'synthetic_demo', createdAt: session.createdAt })
    created.push({ session, feedback })
  }
  const actualMemory = await AgentMemory.findOne({ userId }).lean()
  const actualFeedback = await Feedback.find({ userId }).sort({ createdAt: 1 }).lean()
  const syntheticMemory = actualFeedback.map((item) => ({ sessionId: item.sessionId, dataOrigin: item.dataOrigin, rating: item.rating, usefulness: item.usefulness, difficultTopics: item.difficultTopics, difficultyLevel: item.difficultyLevel, suggestion: item.suggestions.slice(0, 300), createdAt: item.createdAt }))
  const oldIdSet = new Set(oldIds.map(String))
  const actualEntries = (actualMemory?.previousFeedback || []).filter((item) => item.dataOrigin !== 'synthetic_demo' && !oldIdSet.has(String(item.sessionId || '')))
  const difficultTopics = [...new Set([...actualEntries.flatMap((item) => item.difficultTopics || []), ...history.flatMap((item) => item.feedback.difficultTopics)])]
  const memory = await updateAgentMemory({ userId, changes: {
    previousFeedback: [...actualEntries, ...syntheticMemory].slice(-20),
    weakTopics: [...new Set([...(actualMemory?.weakTopics || []), ...difficultTopics])].slice(-30),
  }, source: 'feedback', dataOrigin: 'synthetic_demo', summary: 'Loaded explicitly labelled synthetic five-session feedback for the adaptation demo.' })
  return { user, sessions: created.map((item) => item.session), feedback: created.map((item) => item.feedback), memory, label: 'Synthetic five-session adaptation scenario' }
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
