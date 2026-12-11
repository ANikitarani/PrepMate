# Judge demo guide

## Start the app

1. Install Node.js 20+, npm, and MongoDB. Start MongoDB.
2. Copy `backend/.env.example` to `backend/.env`; set `MONGODB_URI`. Ollama is optional. If installed, run `ollama list` and set `OLLAMA_MODEL` to a model shown there.
3. From the project root, run `npm install`, `npm --prefix frontend install`, and `npm --prefix backend install`.
4. Start both services with `npm run dev`; open `http://localhost:5173`.
5. The workspace initializes its labelled synthetic demo profile. A disconnected database leaves the API health page available but prevents saved-workspace actions.

## Walkthrough (about five minutes)

1. **Goal and profile:** Show the dashboard goal, current task counts, saved focus topic, and next-task explanation.
2. **Clarification:** The seeded profile already has a role, skill level, and study time, so clear the Placement goal in Settings and save it, then open a new Assistant conversation. Ask “I want to prepare for placements.” The deterministic planner should ask which role is the missing profile detail; answer “Java developer.” With skill and study time already saved, the agent can proceed. The exact clarifications depend on which profile fields are absent.
3. **Plan and tools:** Ask the assistant to build a plan for the role. Show the backend-recorded status steps and the resulting plan/tasks in Learning Plan. Explain whether the response used Ollama or the labelled deterministic fallback.
4. **Feedback adaptation:** In Session History, choose **Load synthetic 5-session demo**. The button replaces only prior synthetic sessions/feedback in the demo profile. Inspect Session History and the dedicated Session 1 vs 5 page. Point out the `Synthetic demo` labels and the feedback records; state clearly that these are scenario fixtures, not actual learner outcomes.
5. **Visible adaptation:** Start a new assistant conversation and ask for a Java placement plan or a next task. The seeded feedback identifies OOP as difficult and asks for smaller examples; show the resulting focus task/reason and the feedback-informed analytics.
6. **Safety and audit:** Open Agent Activity Logs. To safely show server-side approval, issue a DELETE request for a demo task without its confirmation field; expect HTTP 400 and a `confirmation_required` event. Do not follow with the confirmation token during the demo. Show the validation event and concise log detail.
7. **Analytics:** Show completion totals, topic progress, feedback trends, session activity, recommendations, and the activity timeline. Call out any synthetic record labels and that task durations are estimates.

The preloaded profile has values for some clarification fields. The guide clears the goal to demonstrate a missing-role clarification; it does not promise three questions when skill and time are already known.

## Reset and repeat

The synthetic five-session scenario can be loaded again from Session History. To remove all demo records, use the Settings/demo reset workflow only when you intend to clear the whole demo workspace; the API requires `RESET_DEMO_DATA`. Do not reset data during a judge walkthrough unless starting over.

## Evidence and limitations

- Ollama output is genuine only when a configured installed model is reported available; otherwise the UI labels fallback output.
- Synthetic sessions and feedback are labelled and should not be described as actual student interactions.
- The profile header is not authentication; this demo is not for real user data.
- The analytics page uses saved task and session records; it does not measure time spent or infer skill gains.
- Run the backend API tests against MongoDB for database-backed evidence. A skipped test is not an integration pass.
