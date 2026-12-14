# AI Study Buddy

Full-stack study assistant web application built with **React (Vite)** and **Node.js + Express**, featuring an AI study chat interface, notes management with pinning/archiving/duplication/chat-linking, and a learning dashboard.

## Project Structure

- `src/` — React frontend (pages, contexts, hooks, components)
- `server/` — Node.js + Express backend (`routes/`, `services/aiService.js`, `data/notesStore.js`)

## Environment Variables

### Frontend (`.env` in project root `C:\ai-study-buddy-react\.env`)

```env
VITE_API_URL=http://localhost:5000