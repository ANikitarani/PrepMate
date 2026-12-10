export const tasks = [
  { id: 1, title: 'Master the two-pointer pattern', topic: 'Data Structures', description: 'Review the pattern, then solve two array problems without hints.', difficulty: 'Medium', priority: 'High', duration: '35 min', done: true },
  { id: 2, title: 'Tell your project story', topic: 'Behavioral', description: 'Practice a concise STAR response about a challenge you solved.', difficulty: 'Easy', priority: 'High', duration: '20 min', done: false },
  { id: 3, title: 'SQL joins quick practice', topic: 'Databases', description: 'Work through inner, left, and self join interview examples.', difficulty: 'Medium', priority: 'Medium', duration: '30 min', done: false },
  { id: 4, title: 'Big O complexity review', topic: 'Data Structures', description: 'Compare time and space complexity across common operations.', difficulty: 'Hard', priority: 'Medium', duration: '40 min', done: false },
  { id: 5, title: 'Explain REST API design', topic: 'System Design', description: 'Sketch endpoints and discuss status codes for a small service.', difficulty: 'Medium', priority: 'Low', duration: '25 min', done: true },
  { id: 6, title: 'Aptitude: ratios and proportions', topic: 'Aptitude', description: 'Complete a short timed set and review your working.', difficulty: 'Easy', priority: 'Low', duration: '20 min', done: false },
]

export const weeklyProgress = [
  { day: 'Mon', hours: 1.2, tasks: 2 }, { day: 'Tue', hours: 1.8, tasks: 3 },
  { day: 'Wed', hours: 1.4, tasks: 2 }, { day: 'Thu', hours: 2.4, tasks: 4 },
  { day: 'Fri', hours: 1.7, tasks: 3 }, { day: 'Sat', hours: 2.8, tasks: 5 },
  { day: 'Sun', hours: 1.1, tasks: 2 },
]

export const topicPerformance = [
  { topic: 'DSA', score: 78 }, { topic: 'Behavioral', score: 88 },
  { topic: 'Databases', score: 62 }, { topic: 'Aptitude', score: 71 },
  { topic: 'System design', score: 54 },
]

export const activities = [
  { id: 1, action: 'Generated a focused study plan', tool: 'Plan builder', status: 'Completed', time: 'Today, 10:42 AM', result: 'Created a 5-day plan based on your target role and available study time.' },
  { id: 2, action: 'Reviewed DSA practice results', tool: 'Progress analyzer', status: 'Completed', time: 'Today, 9:18 AM', result: 'Found a strong pattern in arrays and a practice opportunity in trees.' },
  { id: 3, action: 'Saved a learning preference', tool: 'Memory manager', status: 'Completed', time: 'Yesterday, 4:35 PM', result: 'Added preference for short examples before deeper explanations.' },
  { id: 4, action: 'Prepared mock interview prompts', tool: 'Interview coach', status: 'In review', time: 'Yesterday, 2:10 PM', result: 'Drafted 6 prompts for the software engineering role.' },
  { id: 5, action: 'Synced weekly progress summary', tool: 'Progress analyzer', status: 'Completed', time: 'Mon, 11:04 AM', result: 'Updated weekly activity summary with 4 study sessions.' },
]

export const sessions = [
  { number: 1, date: 'Oct 12, 2026', topics: ['Arrays', 'Interview fundamentals'], completed: 3, feedback: 'You explain your thinking clearly. Pause to check edge cases before coding.', recommendation: 'Practice two-pointer problems and prepare one project story.' },
  { number: 2, date: 'Oct 16, 2026', topics: ['SQL joins', 'Behavioral practice'], completed: 4, feedback: 'Strong examples. Keep answers focused on your personal contribution.', recommendation: 'Review join types and quantify your project impact.' },
  { number: 3, date: 'Oct 22, 2026', topics: ['Complexity', 'Aptitude'], completed: 2, feedback: 'Good pace on aptitude. Big O explanations need more precision.', recommendation: 'Compare common data structure operation costs.' },
  { number: 4, date: 'Oct 29, 2026', topics: ['REST APIs', 'Trees'], completed: 5, feedback: 'You are getting more structured in both technical and behavioral answers.', recommendation: 'Continue with tree traversal and API trade-offs.' },
  { number: 5, date: 'Nov 05, 2026', topics: ['Mock interview', 'System design'], completed: 6, feedback: 'Noticeable improvement in confidence and answer structure since Session 1.', recommendation: 'Keep building system design fundamentals and do a timed mock.' },
]

export const memoryItems = [
  { id: 1, type: 'Learning goal', title: 'Software Engineer placement', detail: 'Targeting product-focused entry-level roles by March 2027.', icon: 'target' },
  { id: 2, type: 'Strong topic', title: 'Behavioral interviews', detail: 'Clear examples and thoughtful reflection; current confidence 88%.', icon: 'sparkles' },
  { id: 3, type: 'Focus area', title: 'System design foundations', detail: 'Practice breaking down requirements before choosing components.', icon: 'focus' },
  { id: 4, type: 'Learning preference', title: 'Examples first', detail: 'Short worked examples help you understand a new concept faster.', icon: 'book' },
  { id: 5, type: 'Previous feedback', title: 'Explain your trade-offs', detail: 'Your answers are strongest when you state why you chose an approach.', icon: 'message' },
  { id: 6, type: 'Agent recommendation', title: 'Keep sessions bite-sized', detail: '20–35 minute sessions fit your schedule and help build consistency.', icon: 'clock' },
]
