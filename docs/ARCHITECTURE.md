# PrepMate AI architecture

## Request path

```mermaid
flowchart TD
  Candidate --> React[React and Vite workspace]
  React -->|Axios REST; demo scope header| Express[Express API]
  Express --> Guard[Demo-mode, database, scope, validation]
  Guard --> Controllers[Scoped controllers]
  Controllers --> Agent[Agent orchestrator]
  Agent --> Context[Context builder]
  Context --> Memory[Memory and feedback services]
  Agent --> Planner[Ollama structured planner]
  Agent --> Fallback[Deterministic supported-intent planner]
  Agent --> Tools[Allowlisted tools and permission policy]
  Controllers --> Analytics[Analytics and timeline service]
  Tools --> Mongo[(MongoDB / Mongoose)]
  Memory --> Mongo
  Controllers --> Mongo
  Analytics --> Mongo
  Mongo --> Controllers
```

## Agent lifecycle

1. The frontend submits a message for an existing conversation.
2. The API checks the demo profile scope and the session belongs to that profile.
3. The orchestrator records the user message, loads current memory, recent agent conversations, plans, tasks, and feedback, then records that scoped context was retrieved.
4. Ollama is queried only when a model is configured and available. Its response is parsed as structured JSON. Otherwise, a deterministic planner handles supported actions and labels the response accordingly.
5. The server rejects unregistered tools, unknown fields, invalid values, invalid record IDs, or a profile that is not an allowed demo profile.
6. Registered tools use the server-assigned user and session IDs. They create/update the relevant MongoDB records and return a concise result.
7. The conversation stores the response and the audit log records the selected tool, validated field names, a concise decision summary, status, and result.

Ollama receives system instructions that describe messages, memory, feedback, and stored content as untrusted data. The model cannot run code or select arbitrary functions. Prompt-injection resistance is not a guarantee that model output can never be influenced by adversarial text.

## Data and feedback

- `User` stores the demo profile, goal, current level, and available daily study minutes.
- `LearningPlan` and `StudyTask` store plans and actionable tasks, with completion timestamps and data provenance.
- `ChatSession` stores conversation messages, session status, and the session-start learning snapshot used in comparisons.
- `Feedback` stores rating, usefulness, difficult topics, explanation difficulty, and suggestions.
- `AgentMemory` stores selected learning facts and bounded feedback/recommendation history. `AgentMemoryEvent` records concise updates.
- `AgentActionLog` stores observable tool decisions and outcomes. `SafetyEvent` records rejected or confirmation-gated requests.

The feedback service ranks repeated difficult topics and explanation preference. The task recommender uses those signals with weak topics, completed topics, task difficulty, priority, and available time. The session comparison displays snapshots and feedback; it does not calculate an improvement score.

`dataOrigin` distinguishes ordinary records (`user`) from seeded or explicitly loaded demo history (`synthetic_demo`). Synthetic records are labelled in the UI and excluded from any claim of actual user outcomes.

## Analytics

`GET /api/analytics/:userId?days=7|30|90` reads profile-owned MongoDB data and returns task totals, status breakdowns, topic completion, weekly task completions, session history, feedback trends, saved recommendations, provenance, and the event timeline. Completed study minutes are derived from estimated task duration, not measured time.

The timeline merges stored session messages, task creation/completion/update timestamps, plan creation, feedback and tool action logs, memory events, and safety events. It returns a bounded, newest-first view.

## Scope and deployment boundary

Data endpoints are gated to the development demo mode and `isDemo` profiles. `X-Demo-User-Id` is a profile scope header, not proof of identity. It prevents accidental cross-profile reads within this demo API but is not an authentication system. Production data access remains disabled until a real authentication and authorization layer is added.
