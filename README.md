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
- Memory: `GET/PUT /api/memory/:userId`
- Sessions: `POST /api/sessions`, `GET /api/sessions/:userId`, `GET /api/sessions/details/:sessionId`, `PUT /api/sessions/:id`
- Feedback: `POST /api/feedback`, `GET /api/feedback/:userId`
- Activity and safety: `GET /api/agent-logs/:userId`, `GET /api/safety-events/:userId`
- Agent: `GET /api/agent/status`, `POST /api/agent/sessions`, `GET /api/agent/sessions/:userId`, `GET /api/agent/sessions/:sessionId/details`, `POST /api/agent/sessions/:sessionId/messages`
- Demo data: `POST /api/demo/initialize`; `POST /api/demo/reset` requires `{ "confirmation": "RESET_DEMO_DATA" }`.

The frontend initializes the demo workspace, then loads its profile, plans, tasks, memory, session history, feedback, activity logs, and safety events through the API. If the API or database is unavailable, the workspace UI falls back to local synthetic demo data. The agent chat requires the backend and persists conversation messages in `ChatSession`.

## Module 4 agent lifecycle

`backend/services/agent/agentOrchestrator.js` loads the active profile, relevant memory, recent sessions, plans, and tasks; asks Ollama for a structured decision; validates selected tools; executes them with server-assigned user scope; and saves messages and action logs. Tool arguments are JSON only and are validated in `toolRegistry.js`; model output never runs as code. `contextBuilder.js` supplies bounded context, while `llmService.js` checks model availability, applies timeouts, parses structured output, and retries once only when the output JSON is malformed. The assistant page displays runtime mode, results, and backend-recorded execution stages.

The registered tools are `createLearningPlan`, `addStudyTask`, `updateTaskStatus`, `getUserProgress`, `retrieveUserMemory`, `saveUserMemory`, `recommendNextTask`, `recordFeedback`, `getSessionHistory`, and `generateProgressSummary`. Tool actions are recorded in `AgentActionLog`.

All user data APIs are currently restricted to synthetic demo profiles while `DEMO_MODE` is enabled outside production. `X-Demo-User-Id` scopes requests and is not authentication. Production disables these demo APIs. Add real authentication and authorization before accessing real user data.

Modules 5–10 are not implemented yet. Personalized multi-stage planning, feedback-driven adaptation, long-term memory policy, session comparison, broader safety controls, real analytics, and hackathon submission materials remain future work.

## Tests

Run backend unit and integration tests with:

```bash
npm --prefix backend test
```

The API integration checks require MongoDB configured in `backend/.env`; Ollama is optional and the agent integration test exercises its labeled deterministic fallback.
