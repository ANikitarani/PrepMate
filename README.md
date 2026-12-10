# PrepMate AI

PrepMate AI is a personal AI placement preparation agent for the Vlinder AI Agent Hackathon, Track 2: Sidekick. This repository currently includes the frontend dashboard and Module 3 backend foundation with MongoDB-backed, synthetic demo data. AI orchestration is not implemented.

## Stack

- **Frontend:** React, Vite, JavaScript, Tailwind CSS, React Router, Axios, Lucide React, Recharts
- **Backend:** Node.js, Express, Mongoose, MongoDB, dotenv, CORS, express-validator

## Structure

```text
aihack/
├── frontend/          # React application and API client
├── backend/
│   ├── config/         # MongoDB connection
│   ├── controllers/    # HTTP handlers
│   ├── middleware/     # Demo scope, validation, error handling
│   ├── models/         # Mongoose schemas
│   ├── routes/         # REST API routes
│   ├── services/       # Demo initialization and data helpers
│   └── test/           # Node test runner API integration suite
├── package.json        # Root development scripts
└── README.md
```

## Prerequisites

- Node.js 20 or newer and npm
- MongoDB, either local or a reachable hosted deployment

## Install

From the project root:

```bash
npm install
npm --prefix frontend install
npm --prefix backend install
```

## Environment

Copy `backend/.env.example` to `backend/.env` and provide your own MongoDB URI:

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/prepmate
CLIENT_URL=http://localhost:5173
DEMO_MODE=true
```

Never commit `backend/.env`. The health endpoint remains available if MongoDB is offline; data APIs return `503` until the database is connected.

## Run

Run both apps from the project root:

```bash
npm run dev
```

Or start them in separate terminals:

```bash
npm run dev:frontend
npm run dev:backend
```

The frontend runs at `http://localhost:5173` and proxies `/api` to port `5000`. CORS allows the configured `CLIENT_URL` origin.

## API overview

- `GET /api` and `GET /api/health` provide API and backend/database status.
- Users: `POST /api/users`, `GET/PUT /api/users/:id`
- Plans: `POST /api/plans`, `GET /api/plans/:userId`, `PUT/DELETE /api/plans/:id`
- Tasks: `POST /api/tasks`, `GET /api/tasks/:userId`, `PUT/DELETE /api/tasks/:id`, `PATCH /api/tasks/:id/complete`
- Memory: `GET/PUT /api/memory/:userId`
- Sessions: `POST /api/sessions`, `GET /api/sessions/:userId`, `GET /api/sessions/details/:sessionId`, `PUT /api/sessions/:id`
- Feedback: `POST /api/feedback`, `GET /api/feedback/:userId`
- Activity and safety: `GET /api/agent-logs/:userId`, `GET /api/safety-events/:userId`
- Demo data: `POST /api/demo/initialize`; `POST /api/demo/reset` requires `{ "confirmation": "RESET_DEMO_DATA" }`.

Data APIs are restricted to synthetic demo profiles while `DEMO_MODE` is enabled outside production. The `X-Demo-User-Id` header scopes requests to the active demo profile and helps prevent accidental cross-profile access; it is not authentication. Production disables these demo APIs. Add real authentication and authorization before storing or accessing real user data.

The frontend initializes the demo workspace, then loads its profile, plans, tasks, memory, session history, feedback, activity logs, and safety events through the API. If the API or database is unavailable, the UI clearly falls back to local synthetic demo data. The study assistant remains a non-persistent demo and does not call an AI service.

## Tests

Run the backend integration suite against the MongoDB connection in `backend/.env`:

```bash
npm --prefix backend test
```
