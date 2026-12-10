const normalized = (value) => String(value || '').trim().toLocaleLowerCase()

export function analyzeFeedback(records = []) {
  const topicCounts = new Map()
  const difficultyCounts = { too_easy: 0, about_right: 0, too_hard: 0 }
  let ratingTotal = 0
  let usefulnessTotal = 0
  for (const item of records) {
    ratingTotal += Number(item.rating) || 0
    usefulnessTotal += Number(item.usefulness) || 0
    if (difficultyCounts[item.difficultyLevel] !== undefined) difficultyCounts[item.difficultyLevel] += 1
    for (const rawTopic of item.difficultTopics || []) {
      const topic = String(rawTopic).trim()
      if (!topic) continue
      const key = normalized(topic)
      const current = topicCounts.get(key) || { topic, count: 0 }
      current.count += 1
      topicCounts.set(key, current)
    }
  }
  const difficultTopics = [...topicCounts.values()].sort((a, b) => b.count - a.count || a.topic.localeCompare(b.topic))
  const preferredDifficulty = Object.entries(difficultyCounts).sort((a, b) => b[1] - a[1])[0]?.[1]
    ? Object.entries(difficultyCounts).sort((a, b) => b[1] - a[1])[0][0]
    : null
  const count = records.length
  const usefulRecommendations = records.filter((item) => Number(item.usefulness) >= 4).flatMap((item) => item.recommendations || [])
  const notUsefulRecommendations = records.filter((item) => Number(item.usefulness) <= 2).flatMap((item) => item.recommendations || [])
  return {
    feedbackCount: count,
    averageRating: count ? Number((ratingTotal / count).toFixed(1)) : null,
    averageUsefulness: count ? Number((usefulnessTotal / count).toFixed(1)) : null,
    preferredDifficulty,
    difficultyCounts,
    difficultTopics,
    recommendationFeedback: {
      useful: usefulRecommendations.map((recommendation) => ({ recommendation, count: 1 })),
      notUseful: notUsefulRecommendations.map((recommendation) => ({ recommendation, count: 1 })),
    },
    recommendations: [
      ...(difficultTopics.length ? [`Prioritize ${difficultTopics[0].topic}${difficultTopics[0].count > 1 ? ` (${difficultTopics[0].count} mentions)` : ''}.`] : []),
      ...(preferredDifficulty === 'too_easy' ? ['Prefer harder tasks and explanations with fewer introductory steps.'] : []),
      ...(preferredDifficulty === 'too_hard' ? ['Prefer easier tasks with smaller steps and more worked examples.'] : []),
      ...(preferredDifficulty === 'about_right' ? ['Keep the current explanation difficulty.'] : []),
    ],
    records: records.map((item) => ({
      sessionId: item.sessionId,
      sessionNumber: item.sessionNumber,
      rating: item.rating,
      usefulness: item.usefulness,
      difficultTopics: item.difficultTopics || [],
      difficultyLevel: item.difficultyLevel,
      suggestions: item.suggestions || '',
      dataOrigin: item.dataOrigin || 'user',
      createdAt: item.createdAt,
    })),
  }
}

export function feedbackPriority(topic, analysis) {
  const match = (analysis?.difficultTopics || []).find((item) => normalized(item.topic) === normalized(topic))
  return match?.count || 0
}

export function feedbackDifficultyScore(difficulty, analysis) {
  if (analysis?.preferredDifficulty === 'too_easy') return ({ Easy: 0, Medium: 1, Hard: 2 })[difficulty] || 0
  if (analysis?.preferredDifficulty === 'too_hard') return ({ Easy: 2, Medium: 1, Hard: 0 })[difficulty] || 0
  return 0
}
