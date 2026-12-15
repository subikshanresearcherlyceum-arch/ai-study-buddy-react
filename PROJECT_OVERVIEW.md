# AI Study Buddy — Project Overview

## Live URLs
- **Frontend (Vercel):** https://ai-study-buddy-react-7eir.vercel.app
- **Backend API (Render):** https://ai-study-buddy-react-weqs.onrender.com

## Tech Stack
- **Frontend:** React, Vite, Tailwind CSS
- **Backend:** Node.js, Express, MongoDB Atlas / Mongoose
- **AI & Study Engine:** Gemini / AI service integration + `src/utils/aiStudyEngine.js` study utilities

## Key Features
- **Authentication & Security:** Register/login flows, protected routes, input checks, and security logging.
- **Notes & Data Management:** Create, edit, optimistic delete with Trash restore, search (`Ctrl+K`), pagination, bulk actions, and Markdown/JSON export.
- **AI Study Tools & RAG:** Note-attached chat with referenced note badges, category summarization, Smart Study Plan generator, MCQ + Short Answer Question Bank, two-note comparison, and interactive flashcards.
- **Monitoring & Admin:** Enriched `/api/health` endpoint (DB/AI status, uptime, memory) and protected admin analytics view.

## Authentication & RAG Flow
- Authenticated requests carry a bearer token/session credentials to the Express API.
- For note-grounded queries, selected note titles and excerpts are passed as context alongside the prompt, and referenced notes are surfaced with the response.

## Environment Variables
- **Frontend (Vercel):** `VITE_API_URL` / `VITE_API_BASE_URL`
- **Backend (Render):** `PORT`, `NODE_ENV`, `MONGODB_URI`, `JWT_SECRET`, `GEMINI_API_KEY` (or configured AI key), `CLIENT_ORIGIN` / `CORS_ORIGIN`

## Known Limitations & Future Improvements
- **Free Tier Constraints:** Render free instances may spin down when idle (causing cold-start delays), and free-tier database/AI quotas apply.
- **Future Improvements:** Add spaced-repetition scheduling queues, Web Speech voice input in chat, and server-persisted trash/version history.
