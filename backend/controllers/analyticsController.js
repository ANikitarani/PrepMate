import mongoose from 'mongoose'
import AgentActionLog from '../models/AgentActionLog.js'
import AgentMemory from '../models/AgentMemory.js'
import AgentMemoryEvent from '../models/AgentMemoryEvent.js'
import ChatSession from '../models/ChatSession.js'
import Feedback from '../models/Feedback.js'
import LearningPlan from '../models/LearningPlan.js'
import SafetyEvent from '../models/SafetyEvent.js'
import StudyTask from '../models/StudyTask.js'
import User from '../models/User.js'
import ApiError from '../utils/ApiError.js'
import asyncHandler from '../utils/asyncHandler.js'
import { requireDemoUser, sendData } from '../services/resourceService.js'
import { buildActivityTimeline, buildWeeklyActivity, calculateCompletion, toTopicAnalytics } from '../services/analyticsService.js'
import { analyzeFeedback } from '../services/feedbackService.js'

export const getUserAnalytics = asyncHandler(async (req, res) => {
  await requireDemoUser(req.params.userId, req.demoUserId)
  const days = Number(req.query.days || 90)
  if (![7, 30, 90].includes(days)) throw new ApiError(400, 'days must be 7, 30, or 90.')
  const userId = new mongoose.Types.ObjectId(req.params.userId)
  const start = new Date(Date.now() - days * 86400000)
  const [user, memory, taskGroups, tasks, plans, sessions, feedback, memoryEvents, logs, safetyEvents, taskCounts] = await Promise.all([
    User.findById(userId).select('learningGoal currentSkillLevel').lean(),
    AgentMemory.findOne({ userId }).select('strongTopics weakTopics previousRecommendations').lean(),
    StudyTask.aggregate([{ $match: { userId } }, { $group: { _id: { topic: '$topic', status: '$status', dataOrigin: '$dataOrigin' }, count: { $sum: 1 } } }]),
    StudyTask.find({ userId }).sort({ completedAt: -1, updatedAt: -1 }).limit(1000).select('title topic status estimatedDuration completedAt createdAt updatedAt dataOrigin').lean(),
    LearningPlan.find({ userId, createdAt: { $gte: start } }).sort({ createdAt: -1 }).limit(100).select('title status dataOrigin createdAt updatedAt').lean(),
    ChatSession.find({ userId }).sort({ sessionNumber: -1 }).limit(100).select('sessionNumber title status topicsCovered tasksCompleted messages learningSnapshot dataOrigin createdAt updatedAt').lean(),
    Feedback.find({ userId, createdAt: { $gte: start } }).sort({ createdAt: 1 }).limit(300).lean(),
    AgentMemoryEvent.find({ userId, createdAt: { $gte: start } }).sort({ createdAt: -1 }).limit(100).lean(),
    AgentActionLog.find({ userId, timestamp: { $gte: start } }).sort({ timestamp: -1 }).limit(100).lean(),
    SafetyEvent.find({ userId, timestamp: { $gte: start } }).sort({ timestamp: -1 }).limit(100).lean(),
    Promise.all(['completed', 'pending', 'in_progress'].map(async (status) => [status, await StudyTask.countDocuments({ userId, status })])),
  ])
  const counts = Object.fromEntries(taskCounts)
  const completedTasks = counts.completed || 0
  const totalTasks = completedTasks + (counts.pending || 0) + (counts.in_progress || 0)
  const sessionsInRange = sessions.filter((session) => new Date(session.createdAt) >= start || new Date(session.updatedAt) >= start)
  const sessionById = new Map(sessions.map((session) => [String(session._id), session]))
  const feedbackAnalysis = analyzeFeedback(feedback.map((item) => ({ ...item, recommendations: sessionById.get(String(item.sessionId))?.learningSnapshot?.recommendations || [] })))
  const topics = toTopicAnalytics(taskGroups, feedbackAnalysis.difficultTopics)
  const sessionHistory = sessionsInRange.map((session) => {
    const sessionFeedback = feedback.find((item) => String(item.sessionId) === String(session._id))
    return {
      _id: session._id, sessionNumber: session.sessionNumber, title: session.title, date: session.createdAt,
      status: session.status, topicsCovered: session.topicsCovered, tasksCompleted: session.tasksCompleted,
      feedback: sessionFeedback ? { rating: sessionFeedback.rating, usefulness: sessionFeedback.usefulness, difficultTopics: sessionFeedback.difficultTopics, difficultyLevel: sessionFeedback.difficultyLevel, suggestions: sessionFeedback.suggestions } : null,
      recommendations: session.learningSnapshot?.recommendations || [], dataOrigin: session.dataOrigin || 'user',
    }
  })
  const timeline = buildActivityTimeline({ sessions: [...sessionsInRange].reverse(), tasks, plans, feedback, memoryEvents, logs, safetyEvents, startTime: start })
  const sessionOrigins = { user: 0, synthetic_demo: 0 }
  const taskOrigins = { user: 0, synthetic_demo: 0 }
  for (const session of sessionsInRange) sessionOrigins[session.dataOrigin === 'synthetic_demo' ? 'synthetic_demo' : 'user'] += 1
  for (const task of tasks) taskOrigins[task.dataOrigin === 'synthetic_demo' ? 'synthetic_demo' : 'user'] += 1
  return sendData(res, {
    generatedAt: new Date(), rangeDays: days,
    overview: {
      totalTasks, completedTasks, pendingTasks: (counts.pending || 0) + (counts.in_progress || 0),
      inProgressTasks: counts.in_progress || 0, completionPercent: calculateCompletion(totalTasks, completedTasks),
      learningGoal: user?.learningGoal || memory?.learningGoal || '', currentSkillLevel: user?.currentSkillLevel || '',
      sessionCount: sessionsInRange.length, feedbackCount: feedback.length,
      averageRating: feedbackAnalysis.averageRating, averageUsefulness: feedbackAnalysis.averageUsefulness,
    },
    weeklyActivity: buildWeeklyActivity(tasks),
    taskBreakdown: [
      { name: 'Completed', value: completedTasks, fill: '#635bdb' },
      { name: 'In progress', value: counts.in_progress || 0, fill: '#a5b4fc' },
      { name: 'Pending', value: counts.pending || 0, fill: '#e8eaf2' },
    ],
    topics: topics.map((item) => ({ ...item, score: item.completionPercent })),
    strongTopics: memory?.strongTopics || [], weakTopics: memory?.weakTopics || [],
    sessionHistory, feedbackTrend: feedback.map((item) => ({
      sessionNumber: sessionById.get(String(item.sessionId))?.sessionNumber ?? null,
      rating: item.rating, usefulness: item.usefulness, date: item.createdAt, dataOrigin: item.dataOrigin || 'user',
    })),
    feedbackSummary: { ...feedbackAnalysis, completedTasks, pendingTasks: (counts.pending || 0) + (counts.in_progress || 0) },
    recentRecommendations: [
      ...(memory?.previousRecommendations || []).slice(-5).reverse().map((item) => ({ title: item.taskTitle, topic: item.topic, reason: item.reason, date: item.createdAt, source: 'memory' })),
      ...logs.filter((item) => item.toolName === 'recommendNextTask').slice(0, 5).map((item) => ({ title: item.resultSummary, reason: item.decisionSummary, date: item.timestamp, source: item.dataOrigin || 'user' })),
    ].slice(0, 8),
    activityTimeline: timeline,
    provenance: { sessionRecords: sessionOrigins, taskRecords: taskOrigins, includesSyntheticData: sessionOrigins.synthetic_demo > 0 || taskOrigins.synthetic_demo > 0 },
  })
})
