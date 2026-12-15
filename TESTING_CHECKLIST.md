# AI Study Buddy — Day 6 Testing Checklist

**Live Frontend:** https://ai-study-buddy-react-7eir.vercel.app  
**Live Backend API:** https://ai-study-buddy-react-weqs.onrender.com  
**Date:** December 15, 2026

| # | Flow / Edge Case | Expected Result | Status |
| :--- | :--- | :--- | :--- |
| 1 | User Registration & Login | New/existing account authenticates cleanly and persists JWT/session token | Pass |
| 2 | Create, Edit & Delete Note | Notes persist in MongoDB Atlas, update in place, and move to Trash with rollback safety | Pass |
| 3 | Search (`Ctrl+K`) & Pagination | Live search filters notes and pagination controls navigate pages accurately | Pass |
| 4 | Category Summary | "Summarize Category" generates structured summary points across matching notes | Pass |
| 5 | Smart Study Plan Generator | Selecting days (1–14) and category produces a day-wise revision plan | Pass |
| 6 | Question Bank (MCQ + Short Answer) | Mixed questions render with interactive MCQ scoring and sample answers | Pass |
| 7 | Explain Difference (2 Notes) | Comparing two notes highlights shared keywords and distinct focus areas | Pass |
| 8 | Interactive Flashcards | Cards flip between question/answer, support Shuffle/Regenerate, and track Known count | Pass |
| 9 | AI Chat & Manual Note Attachment | Prompts return AI responses and display referenced note titles when notes are selected | Pass |
| 10 | Health Endpoint & Cold-Start Banner | `/api/health` reports DB/AI status, uptime, and memory; slow/cold requests surface clear status | Pass |
