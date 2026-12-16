# AI Study Buddy — 6-Minute Live Demo Script

**Live Frontend:** https://ai-study-buddy-react-7eir.vercel.app  
**Live Backend API:** https://ai-study-buddy-react-weqs.onrender.com  
**Target Duration:** ~6 minutes

## 0:00 – 0:45 | Authentication & PWA / Offline Readiness
- Open the live URL (`https://ai-study-buddy-react-7eir.vercel.app`) and sign in to your account.
- Highlight the PWA support (`manifest.json`, offline service worker `sw.js`, "Add to Home Screen" capability) and the offline banner behavior if connectivity drops.

## 0:45 – 2:00 | Notes Management, Bulk Actions, Trash & Export
- Create or view study notes across subjects (e.g., DBMS, Web Development, AI & Data Science).
- Demonstrate `Ctrl+K` quick search, pagination, optimistic delete with Trash restore, bulk actions, and one-click `.MD` / `.JSON` export.

## 2:00 – 3:30 | Contextual RAG Chat (Pinned Notes + Citations + Correction)
- Navigate to **Study Chat** (`/chat`) and pin 1–5 notes to lock them into session context.
- Ask a domain question and point out the grounded response, referenced note titles + short excerpts, and the **"Correct this answer"** feedback option.

## 3:30 – 5:00 | Smart Study Plan, Question Bank, Comparison & Flashcards
- On **Notes** (`/notes`), generate a multi-day **Smart Study Plan** for a chosen category.
- Generate a **Question Bank** (MCQ + Short Answer), select an MCQ answer to show live score tracking, and toggle a short-answer sample solution.
- Run **Explain Difference** between two notes and open **Flashcards** to show flip cards, **Shuffle**, **Regenerate**, and **Known** progress tracking.

## 5:00 – 6:00 | Dashboard Checklist, Knowledge Summary & Admin Analytics
- Visit **Dashboard** (`/dashboard`) to show the Getting Started checklist, sample data seeder, **Personal Knowledge Summary**, and in-app feedback widget.
- Visit **Admin** (`/admin`) to show platform totals, AI feature usage breakdown, `/api/health` telemetry (DB, AI, uptime, memory), and **Export Admin Report (.JSON)**, then wrap up with free-tier trade-offs.
