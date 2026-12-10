import { requestStructuredDecision } from './llmService.js'

/** Use the configured LLM planner when available; delegate to an explicitly labelled rule-based planner otherwise. */
export async function planAgentRequest({ messages, tools, deterministicPlanner }) {
  const result = await requestStructuredDecision(messages, tools)
  if (result.available) return { ...result, mode: 'ollama', decision: result.decision }
  return { ...result, mode: 'deterministic', decision: deterministicPlanner() }
}
