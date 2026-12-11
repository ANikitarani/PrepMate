# PrepMate AI

PrepMate AI is a personal placement preparation sidekick for Vlinder’s AI Agent Hackathon, Track 2 — Sidekick. It combines a React workspace, MongoDB-backed profile data, an agent orchestrator, controlled tools, long-term memory, feedback adaptation, analytics, and safety logs.

The Ollama model is optional. When it is unavailable or unconfigured, the backend uses a deterministic planner for supported actions and labels its response as fallback output. It does not present that output as an LLM result.

## Features

- Clarifies placement goals when required profile details are missing.
- Creates learning plans and tasks through a registered tool list.
- Recommends pending tasks using available time, weak topics, completed work, and feedback.
- Stores selected learning memory and feedback across conversations.
- Captures session ratings, usefulness, difficult topics, explanation difficulty, and suggestions.
- Adapts recommendation ranking and difficulty to recorded feedback.
- Compares session snapshots and provides a clearly labelled synthetic five-session demo.
- Shows task, topic, session, feedback, recommendation, and agent activity analytics from MongoDB records.
- Requires server-checked confirmation values for destructive operations and records safety events.

Synthetic fixture data is labelled in the UI and database. It is for demonstration and is not evidence of actual user progress. The app does not track time spent studying; analytics may sum estimated task durations and label that value as an estimate.

## Stack and structure

- **Frontend:** React 19, Vite, Tailwind CSS, React Router, Axios, Recharts, Lucide React
- **Backend:** Node.js, Express, Mongoose, MongoDB, express-validator
- **Optional local model:** Ollama HTTP API

```text
frontend/             React app, pages, charts, API client
backend/config/       MongoDB connection and index compatibility
backend/controllers/  Scoped REST handlers
backend/middleware/   Demo scope, validation, rate limiting, safe errors
backend/models/       User, plan, task, memory, session, feedback, and audit schemas
backend/routes/       REST API route groups
backend/services/     Agent, memory, feedback, analytics, and safety services
backend/test/         Node test runner suites
docs/                 Architecture, demo guide, video script, submission write-up
```

## Architecture

```mermaid
flowchart LR
  U[Candidate] --> R[React and Vite]
  R -->|REST and demo profile scope| E[Express API]
  E --> V[Validation and profile ownership checks]
  V --> A[Agent orchestrator]
  A --> P[Planner]
  A --> T[Registered tool policy]
  A --> M[Memory and feedback services]
  A -. optional .-> O[Ollama]
  E --> N[Analytics and activity services]
  T --> D[(MongoDB)]
  M --> D
  N --> D
  D --> E
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the actual request lifecycle, collections, permissions, and data boundaries.

## Setup

Requirements: Node.js 20+, npm, and a reachable MongoDB instance. Ollama and an installed model are optional.

```bash
npm install
npm --prefix frontend install
npm --prefix backend install
```

Copy `backend/.env.example` to `backend/.env` and set the database connection. Keep `.env` private and never commit it.

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/prepmate
CLIENT_URL=http://localhost:5173
DEMO_MODE=true
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=
OLLAMA_TIMEOUT_MS=30000
```

Start MongoDB before using data endpoints. The health endpoints respond when the database is offline, but MongoDB-backed APIs return `503`.

### Ollama (optional)

Check locally installed models with:

```bash
ollama list
```

Set `OLLAMA_MODEL` to an installed model name. `GET /api/agent/status` reports whether the configured model is available. No model is assumed to be installed.

## Run

Run both services from the repository root:

```bash
npm run dev
```

Or run them separately:

```bash
npm run dev:backend
npm run dev:frontend
```

The Vite app is at `http://localhost:5173`; Express is at `http://localhost:5000`. The workspace initializes a labelled demo profile in development mode.

## Agent and data model

The agent loads profile-scoped memory, recent conversations, plans, tasks, and feedback. Ollama returns structured JSON containing a short response, optional clarification, and calls to named tools. The server validates each call and executes only registered handlers; model output is never executed as code. If Ollama is unavailable, a deterministic planner handles supported intent patterns and labels the result as fallback output.

Registered tools: `createLearningPlan`, `addStudyTask`, `updateTaskStatus`, `getUserProgress`, `retrieveUserMemory`, `saveUserMemory`, `recommendNextTask`, `recordFeedback`, `getSessionHistory`, and `generateProgressSummary`.

Main collections:

- `User`, `LearningPlan`, `StudyTask`
- `ChatSession`, `Feedback`
- `AgentMemory`, `AgentMemoryEvent`
- `AgentActionLog`, `SafetyEvent`

`AgentMemory` stores selected learning profile facts and concise feedback summaries, not every chat message. `Feedback` stores per-session ratings and preferences. Session, task, plan, feedback, and audit records include synthetic provenance where applicable.

## API overview

All data routes are demo-only and require the `X-Demo-User-Id` scope header, except initialization and user creation. This header is not authentication.

- Health: `GET /api`, `GET /api/health`
- Users: `POST /api/users`, `GET/PUT /api/users/:id`
- Plans: `POST /api/plans`, `GET /api/plans/:userId`, `PUT/DELETE /api/plans/:id`
- Tasks: `POST /api/tasks`, `GET /api/tasks/:userId`, `PUT/DELETE /api/tasks/:id`, `PATCH /api/tasks/:id/complete`
- Memory: `GET/PUT/DELETE /api/memory/:userId`, plus `/search`, `/history`, and `/summary`
- Sessions: `POST /api/sessions`, `GET /api/sessions/:userId`, `GET /api/sessions/details/:sessionId`, `PUT /api/sessions/:id`
- Feedback: `POST /api/feedback`, `GET /api/feedback/:userId`, `GET /api/feedback/:userId/analysis`
- Analytics: `GET /api/analytics/:userId?days=7|30|90`
- Activity and safety: `GET /api/agent-logs/:userId`, `GET /api/safety-events/:userId`
- Agent: `GET /api/agent/status`, `GET /api/agent/recommendations/next`, conversation create/list/detail/message routes under `/api/agent/sessions`
- Demo: `POST /api/demo/initialize`, `POST /api/demo/adaptive-scenario`, `POST /api/demo/reset`

Destructive operations require these request values: `DELETE_STUDY_TASK`, `DELETE_LEARNING_PLAN`, `CLEAR_AGENT_MEMORY`, and `RESET_DEMO_DATA`. The backend checks the confirmation independently of the frontend dialog.

## Feedback, analytics, and synthetic demo

Feedback analysis counts repeated difficult topics, summarizes rating and usefulness, and observes preferred explanation difficulty. Recommendations prioritize difficult topics and shift toward harder or simpler tasks when feedback indicates that prior material was too easy or too difficult.

Analytics uses MongoDB records: task totals, completion timestamps, topic completion, session snapshots, feedback, recommendations, action logs, memory events, and safety events. The weekly view counts completed tasks by recorded completion date. Estimated minutes are derived from task estimates and do not represent a time-tracking feature.

From **Session History**, choose **Load synthetic 5-session demo** to load a reproducible, clearly labelled scenario. It replaces only the profile’s prior synthetic sessions and their feedback. The dedicated Session 1 vs 5 page compares stored snapshots without generating improvement scores. See [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md) for judge steps.

## Safety and deployment limits

The demo backend validates object IDs, exact tool inputs, registered permission names, profile ownership, and destructive confirmations. It redacts credential-like strings from audit summaries and rate-limits agent messages to 30 per profile and client IP per five-minute process window. Prompt-injection defenses reduce risk but cannot guarantee that untrusted content will never influence a model.

**This is not production authentication.** `X-Demo-User-Id` is a demo scope mechanism, and demo data APIs are disabled in production. Add real authentication, authorization, deployment rate limiting, and operational monitoring before handling real user accounts.

## Verification

```bash
node backend/test/agent.test.js
node backend/test/api.test.js
npm --prefix frontend run build
```

The API test skips database-backed assertions when MongoDB is unavailable and reports that condition. Do not count skipped database checks as live integration passes. Current test evidence and limitations are recorded in [docs/SUBMISSION.md](docs/SUBMISSION.md).

## Hackathon documents

- [Architecture](docs/ARCHITECTURE.md)
- [Reproducible demo guide](docs/DEMO_GUIDE.md)
- [Three-minute video script](docs/VIDEO_SCRIPT.md)
- [Technical submission write-up](docs/SUBMISSION.md)
