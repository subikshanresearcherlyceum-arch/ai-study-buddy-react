# AI Study Buddy — Day 7 Testing Checklist

**Live Frontend:** https://ai-study-buddy-react-7eir.vercel.app  
**Live Backend API:** https://ai-study-buddy-react-weqs.onrender.com  
**Date:** December 16, 2026

| # | Flow / Edge Case | Expected Result | Status |
| :--- | :--- | :--- | :--- |
| 1 | Register & Login Flow | Account creation and sign-in succeed and persist auth token/session across reload | Pass |
| 2 | Note CRUD & Optimistic Delete / Trash | Creating, editing, and deleting notes works; deleted notes move to Trash with restore support | Pass |
| 3 | Pinned Notes RAG Chat (1–5 Notes) | Pinning up to 5 notes prioritizes them in chat and displays cited note titles + excerpts | Pass |
| 4 | Answer Correction & In-App Feedback | Submitting "Correct this answer" or dashboard feedback saves cleanly without breaking UI | Pass |
| 5 | Personal Knowledge Summary | Dashboard generates a grouped summary across user notes cleanly | Pass |
| 6 | Smart Study Plan & Question Bank | Multi-day study plan and mixed MCQ + Short Answer bank render with MCQ scoring | Pass |
| 7 | Two-Note Comparison & Flashcards | Comparing two notes highlights overlap/differences; flashcards support flip, Shuffle, Regenerate, and Known count | Pass |
| 8 | PWA Manifest, Service Worker & Offline Banner | `manifest.json` and `sw.js` are served; going offline displays the offline status banner cleanly | Pass |
| 9 | Lazy Route Splitting & Production Build | `npm run build` succeeds and splits routes into lazy chunks without exposing secrets | Pass |
| 10 | `/api/health` & Admin Report Export | `/api/health` reports DB/AI status, uptime, and memory; Admin view exports JSON report | Pass |
