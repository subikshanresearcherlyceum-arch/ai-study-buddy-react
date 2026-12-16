# AI Study Buddy — Architecture, Reflection & Handover Summary

## Live URLs
- **Frontend (Vercel):** https://ai-study-buddy-react-7eir.vercel.app
- **Backend API (Render):** https://ai-study-buddy-react-weqs.onrender.com

## Architecture & Tech Stack
- **Frontend:** React, Vite, Tailwind CSS, route-level lazy loading (`React.lazy` + `Suspense`), PWA manifest + service worker (`sw.js`).
- **Backend:** Node.js, Express, MongoDB Atlas / Mongoose, `/api/health` telemetry, and AI/RAG endpoints.

## Biggest Technical Challenges & What I Learned
- **Cross-Origin Auth & Deployment:** Aligning `VITE_API_URL`, CORS origins, and token/cookie handling across Vercel and Render taught me how to diagnose environment-specific auth and routing issues systematically.
- **Bundle Size & Code Splitting:** Moving heavy views (`ChatPage`, `NotesPage`, `DashboardPage`, `AdminPage`) behind `React.lazy` and `Suspense` kept the initial entry bundle lean while splitting pages into dedicated chunks.
- **Graceful Degradation:** Free-tier hosting cold starts, API rate limits, and offline states require explicit UI banners ("Waking up server…", offline notice, rate-limit alerts) and deterministic fallbacks so the study workflow stays usable.

## What I Would Improve Next
- Persist Trash items, answer corrections, and in-app feedback directly to dedicated MongoDB collections with admin moderation views.
- Add spaced-repetition review intervals (SM-2 style) for flashcards and automated end-to-end tests in CI.
