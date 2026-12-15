# AI Study Buddy

Full-stack study assistant built with **React + Vite** on the frontend and **Node.js + Express + MongoDB Atlas** on the backend, enhanced with AI study tools and note-aware workflows.

## Live Deployment
- **Frontend:** https://ai-study-buddy-react-7eir.vercel.app
- **Backend API:** https://ai-study-buddy-react-weqs.onrender.com

## Deployment Steps
1. **Backend (Render):** Connect the repository, set root/build/start commands for the Express server, configure environment variables (`MONGODB_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, CORS origin), and deploy.
2. **Frontend (Vercel):** Import the Vite project, set `VITE_API_URL` to the Render backend URL, and deploy to production.

## Environment Variables
- **Frontend:** `VITE_API_URL`, `VITE_API_BASE_URL`
- **Backend:** `PORT`, `NODE_ENV`, `MONGODB_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, allowed frontend origin(s)

## How Authentication & RAG Work
- Users sign in to obtain a token/session used for protected note, chat, profile, and admin endpoints.
- Users can attach notes to study prompts so the AI grounds answers in their saved material and displays referenced note titles.

## Known Limitations
- Render free-tier web services can sleep after inactivity, resulting in a brief initial wake-up delay.
- Free-tier MongoDB Atlas storage and Gemini/AI API quotas are subject to rate and usage limits.
