# AI Study Buddy

Full-stack study assistant built with **React + Vite** on the frontend and **Node.js + Express + MongoDB Atlas** on the backend, featuring contextual RAG chat, study tools, PWA support, and system telemetry.

## Live URLs
- **Frontend (Vercel):** https://ai-study-buddy-react-7eir.vercel.app
- **Backend API (Render):** https://ai-study-buddy-react-weqs.onrender.com

## Key Features
- **Contextual RAG Chat:** Pin 1–5 notes per session, view cited note titles and short excerpts, and submit answer corrections.
- **AI Study Tools:** Smart Study Plan generator, MCQ + Short Answer Question Bank with scoring, two-note comparison, category summaries, and interactive Flashcards (flip, Shuffle, Regenerate, Known counter).
- **Notes & Data Management:** Create/edit notes, optimistic delete with Trash restore, `Ctrl+K` search, pagination, bulk actions, and `.MD` / `.JSON` export.
- **PWA & Performance:** Web app manifest (`public/manifest.json`), service worker (`public/sw.js`) with offline banner, and route-level lazy loading (`React.lazy` + `Suspense`).
- **Analytics & Health:** Enriched `/api/health` endpoint (DB/AI readiness, uptime, memory) and Admin analytics with JSON export.

## Environment Variables
- **Frontend (Vercel):** `VITE_API_URL`, `VITE_API_BASE_URL`
- **Backend (Render):** `PORT`, `NODE_ENV`, `MONGODB_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, allowed frontend origin(s)

## Known Limitations
- Render free-tier services may sleep after inactivity, causing a brief cold-start delay on initial requests.
- Free-tier MongoDB Atlas storage and AI API quotas impose usage and rate limits.
