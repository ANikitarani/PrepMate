# Technical submission write-up

## Problem

Students often need to coordinate a placement goal, topic practice, task tracking, learning preferences, and review feedback. PrepMate AI brings those pieces into one profile-scoped preparation workspace.

## Solution and architecture

The React/Vite client calls a Node.js/Express API. Mongoose persists profiles, plans, tasks, sessions, feedback, memory, agent actions, and safety events in MongoDB. The agent orchestrator builds bounded profile context, asks Ollama for structured decisions when a configured model is available, and executes only server-registered tools. A deterministic planner supports a limited set of intents when Ollama is unavailable.

## Agent behavior

The agent can ask for missing placement details, create plans/tasks, report progress, retrieve or update selected memory, record feedback, and recommend the next task. Tool fields and IDs are validated server-side. The user/profile scope is not accepted from model arguments.

## Memory and adaptation

Long-term memory stores selected goals, skill level, strengths, weak topics, completed topics, preferences, feedback summaries, and recommendation history. Session feedback records rating, usefulness, difficult topics, explanation difficulty, and suggestions. Repeated difficult topics influence task ranking; “too easy” or “too hard” feedback affects task difficulty preference. Session comparisons use saved snapshots and feedback. The five-session judge scenario is synthetic and is labelled as such.

## Safety and control

The demo API checks profile scope and ownership, uses an allowlisted tool registry, rejects invalid tool inputs, redacts audit summaries, rate-limits agent messages, and requires server-checked confirmation values for destructive actions. Safety events and concise action records are viewable in the application. Prompt-injection defenses reduce risk but do not eliminate it.

## Testing evidence

Automated backend unit tests cover structured output parsing, tool allowlisting and validation, deterministic clarification, adaptive feedback ranking, audit redaction, analytics calculations, and timeline provenance. The API integration suite covers MongoDB persistence, profile isolation, CRUD, feedback, scenario loading, confirmation, agent workflow, and analytics when MongoDB is available. Frontend production build is checked with Vite. Record the actual test output from the submission environment; MongoDB-skipped assertions must not be reported as passing integration tests.

## Limitations

- The current API is demo-profile-only. `X-Demo-User-Id` is not authentication; do not use this build with real user accounts.
- Ollama is optional and no specific model is guaranteed installed. Deterministic fallback supports only defined request patterns.
- The application records task completion timestamps and estimated durations, not real time spent studying.
- Synthetic demo history makes the feedback scenario reproducible but is not evidence of actual learner behavior or improvement.
- Browser-driven end-to-end testing and live database checks require an environment with reachable MongoDB and the desired browser/runtime services.
