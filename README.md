# PrepMate AI

PrepMate AI is a personal placement preparation agent that helps students prepare with more clarity and confidence. This repository contains Module 1: the application foundation and service connection for the Vlinder **Beyond the Chat Box** AI Agent Hackathon.

## Selected hackathon track

Beyond the Chat Box — Personal AI Placement Preparation Agent.

## Technology stack

- **Frontend:** React, Vite, JavaScript, Tailwind CSS, React Router, Axios, Lucide React
- **Backend:** Node.js, Express, MongoDB, Mongoose, dotenv, CORS
- **Development:** concurrently, nodemon

## Project structure

```text
aihack/
├── frontend/
│   ├── public/
│   └── src/ (components, pages, layouts, services, hooks, context, assets)
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   └── utils/
├── .gitignore
├── package.json
└── README.md
```

## Prerequisites

- Node.js 20 or newer and npm
- MongoDB is optional for the initial health endpoint; install/run it to enable database connectivity

## Install

From the project root:

```bash
npm install
npm --prefix frontend install
npm --prefix backend install
```

## Environment setup

Copy `backend/.env.example` to `backend/.env` and adjust values if needed:

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/prepmate
CLIENT_URL=http://localhost:5173
```

The backend starts even if MongoDB is unavailable. It logs a clear connection error, while the health API remains available.

## Run the application

Run both applications from the root:

```bash
npm run dev
```

Or run them separately in two terminals:

```bash
npm run dev:frontend
npm run dev:backend
```

The Vite development server runs at `http://localhost:5173` and proxies `/api` requests to the backend on port `5000`. If port `5000` is already in use, set `BACKEND_PORT` for the frontend process to match the port used by the backend.

## API

- `GET /api` — basic API information
- `GET /api/health` — returns `{ "success": true, "message": "PrepMate AI backend is running" }`

The welcome page checks `/api/health` and displays the backend connection status.
