import { body, param } from 'express-validator'

const string = (field, { min = 0, max = 500, required = false } = {}) => {
  const rule = body(field)
  return (required ? rule.exists({ values: 'falsy' }) : rule.optional({ nullable: true })).isString().trim().isLength({ min, max })
}

const enumValue = (field, values, required = false) => {
  const rule = body(field)
  return (required ? rule.exists({ values: 'falsy' }) : rule.optional({ nullable: true })).isIn(values)
}

const stringArray = (field, maxItems = 30) => [
  body(field).optional({ nullable: true }).isArray({ max: maxItems }),
  body(`${field}.*`).optional({ nullable: true }).isString().trim().isLength({ max: 300 }),
]

export const objectIdParam = (field = 'id') => param(field).isMongoId().withMessage(`A valid ${field} is required.`)

export const createUserRules = [
  string('name', { min: 2, max: 100, required: true }),
  body('email').exists({ values: 'falsy' }).isEmail().normalizeEmail().withMessage('A valid email address is required.'),
  string('profileImage', { max: 2048 }),
  string('learningGoal', { max: 500 }),
  enumValue('currentSkillLevel', ['beginner', 'intermediate', 'advanced']),
  body('dailyStudyGoal').optional().isInt({ min: 15, max: 600 }).toInt(),
]

export const updateUserRules = [
  objectIdParam(), string('name', { min: 2, max: 100 }), body('email').optional().isEmail().normalizeEmail(),
  string('profileImage', { max: 2048 }), string('learningGoal', { max: 500 }),
  enumValue('currentSkillLevel', ['beginner', 'intermediate', 'advanced']),
  body('dailyStudyGoal').optional().isInt({ min: 15, max: 600 }).toInt(),
]

export const createPlanRules = [
  body('userId').isMongoId(), string('title', { min: 2, max: 160, required: true }),
  string('description', { max: 1200 }), string('targetRole', { max: 120 }),
  body('startDate').optional().isISO8601().toDate(), body('targetDate').optional().isISO8601().toDate(),
  enumValue('status', ['active', 'paused', 'completed', 'archived']),
]

export const updatePlanRules = [
  objectIdParam(), string('title', { min: 2, max: 160 }), string('description', { max: 1200 }), string('targetRole', { max: 120 }),
  body('startDate').optional().isISO8601().toDate(), body('targetDate').optional({ nullable: true }).isISO8601().toDate(),
  enumValue('status', ['active', 'paused', 'completed', 'archived']),
]

export const createTaskRules = [
  body('userId').isMongoId(), body('learningPlanId').isMongoId(), string('title', { min: 2, max: 180, required: true }),
  string('description', { max: 1200 }), string('topic', { min: 1, max: 100, required: true }),
  enumValue('difficulty', ['Easy', 'Medium', 'Hard']), enumValue('priority', ['Low', 'Medium', 'High']),
  body('estimatedDuration').optional().isInt({ min: 5, max: 600 }).toInt(),
  enumValue('status', ['pending', 'in_progress', 'completed']),
]

export const updateTaskRules = [
  objectIdParam(), string('title', { min: 2, max: 180 }), string('description', { max: 1200 }), string('topic', { min: 1, max: 100 }),
  enumValue('difficulty', ['Easy', 'Medium', 'Hard']), enumValue('priority', ['Low', 'Medium', 'High']),
  body('estimatedDuration').optional().isInt({ min: 5, max: 600 }).toInt(), enumValue('status', ['pending', 'in_progress', 'completed']),
]

export const userIdParamRules = [objectIdParam('userId')]
export const idParamRules = [objectIdParam()]
export const sessionIdParamRules = [objectIdParam('sessionId')]

export const updateMemoryRules = [
  objectIdParam('userId'), string('learningGoal', { max: 500 }),
  ...stringArray('strongTopics'), ...stringArray('weakTopics'), ...stringArray('completedTopics'), ...stringArray('learningPreferences'),
  enumValue('currentSkillLevel', ['beginner', 'intermediate', 'advanced']),
  enumValue('preferredLearningStyle', ['examples_first', 'visual', 'reading', 'practice_first', 'mixed']),
  body('observations').optional({ nullable: true }).isArray({ max: 20 }),
  body('observations.*.topic').optional({ nullable: true }).isString().trim().isLength({ max: 100 }),
  body('observations.*.observation').isString().trim().isLength({ min: 1, max: 500 }),
]

export const createSessionRules = [
  body('userId').isMongoId(), body('sessionNumber').optional().isInt({ min: 1 }).toInt(),
  string('title', { max: 160 }), ...stringArray('topicsCovered'), enumValue('status', ['active', 'completed', 'paused']),
  body('messages').optional().isArray({ max: 100 }), body('messages.*.role').optional().isIn(['user', 'assistant', 'system']),
  body('messages.*.content').optional().isString().trim().isLength({ min: 1, max: 10000 }),
]

export const updateSessionRules = [
  objectIdParam(), string('title', { min: 2, max: 160 }), ...stringArray('topicsCovered'),
  enumValue('status', ['active', 'completed', 'paused']), body('messages').optional().isArray({ max: 100 }),
  body('messages.*.role').optional().isIn(['user', 'assistant', 'system']),
  body('messages.*.content').optional().isString().trim().isLength({ min: 1, max: 10000 }),
]

export const feedbackRules = [
  body('userId').isMongoId(), body('sessionId').isMongoId(), body('rating').isInt({ min: 1, max: 5 }).toInt(),
  body('usefulness').isInt({ min: 1, max: 5 }).toInt(), ...stringArray('difficultTopics'),
  enumValue('difficultyLevel', ['too_easy', 'about_right', 'too_hard']), string('suggestions', { max: 1200 }),
]
