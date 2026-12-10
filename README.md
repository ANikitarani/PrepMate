# PrepMate AI

PrepMate AI is a personal placement preparation sidekick for the Vlinder AI Agent Hackathon, Track 2. Modules 1–4 include a React dashboard, MongoDB-backed demo APIs, and an agent orchestrator that uses Ollama when a configured local model is available. The agent can clarify placement goals, invoke registered tools, and persist conversations and tool activity. If Ollama is unavailable, a small rule-based fallback handles explicitly supported actions and labels those replies as non-LLM output.

## Stack

- **Frontend:** React, Vite, JavaScript, Tailwind CSS, React Router, Axios, Lucide React, Recharts
- **Backend:** Node.js, Express, Mongoose, MongoDB, dotenv, CORS, express-validator
- **Local model runtime:** Ollama HTTP API (optional; no model is assumed to be installed)

## Structure

```text
frontend/             React application and API client
backend/config/       MongoDB connection
backend/controllers/  HTTP handlers
backend/middleware/   Demo scope, validation, error handling
backend/models/       Mongoose schemas
backend/routes/       REST API routes
backend/services/     Demo helpers and agent orchestration/tools
backend/test/         Node test runner suites
README.md
```

## Prerequisites and install

- Node.js 20 or newer and npm
- MongoDB, either local or a reachable hosted deployment
- Ollama is optional; the backend does not assume that a model is installed.

From the project root:

```bash
npm install
npm --prefix frontend install
npm --prefix backend install
```

Copy `backend/.env.example` to `backend/.env` and provide your MongoDB URI and an installed Ollama model if available:

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/prepmate
CLIENT_URL=http://localhost:5173
DEMO_MODE=true
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=
OLLAMA_TIMEOUT_MS=30000
```

Set `OLLAMA_MODEL` to a model installed locally. Run `ollama list` to see installed models. `GET /api/agent/status` checks the configured model against Ollama's `/api/tags`. If no model is configured, Ollama is offline, or the selected model is missing, the agent reports deterministic fallback mode. Never commit `backend/.env`.

## Run

Run both apps from the project root with `npm run dev`, or separately:

```bash
npm run dev:frontend
npm run dev:backend
```

The frontend runs at `http://localhost:5173` and proxies `/api` to port `5000`. CORS allows the configured `CLIENT_URL` origin. The health endpoint remains available if MongoDB is offline; data APIs return `503` until the database is connected.

## API overview

- `GET /api` and `GET /api/health` provide API and backend/database status.
- Users: `POST /api/users`, `GET/PUT /api/users/:id`
- Plans: `POST /api/plans`, `GET /api/plans/:userId`, `PUT/DELETE /api/plans/:id`
- Tasks: `POST /api/tasks`, `GET /api/tasks/:userId`, `PUT/DELETE /api/tasks/:id`, `PATCH /api/tasks/:id/complete`
- Memory: `GET/PUT/DELETE /api/memory/:userId`, `GET /api/memory/:userId/search?q=...`, `GET /api/memory/:userId/history`, `GET /api/memory/:userId/summary`
- Sessions: `POST /api/sessions`, `GET /api/sessions/:userId`, `GET /api/sessions/details/:sessionId`, `PUT /api/sessions/:id`
- Feedback: `POST /api/feedback`, `GET /api/feedback/:userId`, `GET /api/feedback/:userId/analysis`
- Activity and safety: `GET /api/agent-logs/:userId`, `GET /api/safety-events/:userId`
- Agent: `GET /api/agent/status`, `GET /api/agent/recommendations/next`, `POST /api/agent/sessions`, `GET /api/agent/sessions/:userId`, `GET /api/agent/sessions/:sessionId/details`, `POST /api/agent/sessions/:sessionId/messages`
- Demo data: `POST /api/demo/initialize`; `POST /api/demo/adaptive-scenario` with the scoped `userId` loads an explicitly labelled synthetic five-session scenario; `POST /api/demo/reset` requires `{ "confirmation": "RESET_DEMO_DATA" }`.

The frontend initializes the demo workspace, then loads its profile, plans, tasks, memory, session history, feedback, activity logs, and safety events through the API. If the API or database is unavailable, the workspace UI falls back to local synthetic demo data. The agent chat requires the backend and persists conversation messages in `ChatSession`.

## Module 4 agent lifecycle

`backend/services/agent/agentOrchestrator.js` loads the active profile, relevant memory, recent sessions, plans, and tasks; asks Ollama for a structured decision; validates selected tools; executes them with server-assigned user scope; and saves messages and action logs. Tool arguments are JSON only and are validated in `toolRegistry.js`; model output never runs as code. `contextBuilder.js` supplies bounded context, while `llmService.js` checks model availability, applies timeouts, parses structured output, and retries once only when the output JSON is malformed. The assistant page displays runtime mode, results, and backend-recorded execution stages.

The registered tools are `createLearningPlan`, `addStudyTask`, `updateTaskStatus`, `getUserProgress`, `retrieveUserMemory`, `saveUserMemory`, `recommendNextTask`, `recordFeedback`, `getSessionHistory`, and `generateProgressSummary`. Tool actions are recorded in `AgentActionLog`.

## Module 5 plan and task workflow

The assistant planner receives the profile's role goal and skill/time settings, saved memory, recent feedback, completed topics, and current tasks. When enough information is available, it can create a learning plan and staged tasks through the registered tools. Missing target-role details trigger a clarification. The deterministic fallback generates explicitly labeled rule-based tasks from the role and saved focus topics; it avoids topics already marked complete and fits estimated task duration to the daily study window.

The learning plan page also supports creating a plan from user-entered details, adding and editing task title, description, topic, priority, difficulty, duration and status, reopening completed work, and confirming task or plan deletion. Completion timestamps are stored on `StudyTask`. The next-task endpoint considers saved weak topics, recent difficult-topic feedback, completed topics, priority and available minutes, then returns an explanation. Dashboard and plan views refresh progress and the recommendation after task changes.

## Module 6 long-term memory

`AgentMemory` stores the profile goal and level, strengths, weak and completed topics, preferences, feedback summaries, previous recommendations and concise learning observations. Feedback, completed-topic milestones and new recommendations update memory through controlled services; ordinary chat messages are not copied into permanent memory. `AgentMemoryEvent` records changed field names and concise update summaries. The Memory Center supports profile-scoped search, editing, selected-item removal with confirmation, full-memory clearing with backend confirmation, history, and a factual learning-history summary. Credential-like strings are redacted before memory writes. API queries are scoped to the active demo profile.

All user data APIs are currently restricted to synthetic demo profiles while `DEMO_MODE` is enabled outside production. `X-Demo-User-Id` scopes requests and is not authentication. Production disables these demo APIs. Add real authentication and authorization before accessing real user data.

## Module 7 feedback adaptation

Session feedback records include a 1–5 rating, usefulness, difficult topics, explanation difficulty, and suggestions. `GET /api/feedback/:userId/analysis` summarizes topic repetition, rating/usefulness averages, preferred difficulty, recommendation usefulness, and task completion counts. Task recommendations prioritize topics repeatedly marked difficult and adjust task difficulty when feedback says explanations were too easy or too hard. New session records capture a learning snapshot so session comparisons use saved goal, weak topics, recommendation, plan, and task counts rather than an assumed growth score.

The Session History page collects feedback and compares selected sessions from their saved records. “Load synthetic 5-session demo” explicitly replaces only prior synthetic history for that profile and seeds five clearly marked synthetic sessions and feedback entries. This is a reproducible demonstration; it does not claim actual user improvement. Ask the assistant for a new plan after loading it to see prior feedback influence task choices. Synthetic records have `dataOrigin: synthetic_demo`; ordinary sessions and feedback default to `user`.

## Module 8 safety and audit

Tool execution passes a server-side allowlist, validates the exact JSON field set and values, checks the registered permission policy, and verifies the profile is a demo user. Tool names and user scope are assigned or checked by the server; model output is never executed as code. Ollama receives system instructions that identify messages, memory, feedback, and stored text as untrusted data. Rejected tool calls and invalid or out-of-scope requests create profile-scoped safety events without recording raw request contents. Audit log summaries redact credential-like strings, email addresses, and URLs.

Agent message requests are limited to 30 per profile and client IP per five-minute window in each backend process. Exceeding the limit returns HTTP 429 and records a safety event.

Deleting a task requires `{ "confirmation": "DELETE_STUDY_TASK" }`; deleting a plan and its tasks requires `{ "confirmation": "DELETE_LEARNING_PLAN" }`; clearing memory requires `{ "confirmation": "CLEAR_AGENT_MEMORY" }`; resetting demo data requires `{ "confirmation": "RESET_DEMO_DATA" }`. Controllers enforce these values independently of frontend dialogs. Obsolete unique indexes on activity and safety event types are removed at database connection so repeated audit events can be recorded.

The activity page shows action, tool, status, timestamp, validated fields, concise decision summary, and result; the safety section lists rejections and confirmation checks. The demo scope header is not authentication, so real-user deployment still requires an authentication and authorization layer.

Modules 9–10 remain unimplemented.

## Tests

Run backend unit and integration tests with:

```bash
npm --prefix backend test
```

The API integration checks require MongoDB configured in `backend/.env`; Ollama is optional and the agent integration test exercises its labeled deterministic fallback.
