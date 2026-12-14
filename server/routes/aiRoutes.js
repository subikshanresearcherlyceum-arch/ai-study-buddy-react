import { Router } from "express";
import { requireAuth } from "../middleware/authMiddleware.js";
import {
  improveNoteWithAI,
  explainLike15WithAI,
  generateQuizFromNote,
  compareTwoNotesWithAI,
  generateStudySessionFromNotes,
  getUserDashboardAnalytics,
} from "../services/aiService.js";
import {
  getUserProfile,
  getUserNotes,
  getUserConversations,
  resetUserDataRecords,
} from "../data/store.js";

const router = Router();
router.use(requireAuth);

router.post("/improve-note", async (req, res, next) => {
  try {
    const { title = "", content = "", category = "General", tone } = req.body || {};
    if (!String(content || "").trim()) {
      return res.status(400).json({ error: "Note content is required." });
    }
    const profile = await getUserProfile(req.user.id, req.user.name);
    const result = await improveNoteWithAI({
      userId: req.user.id,
      title,
      content: String(content).trim(),
      category,
      tone: tone || profile.preferredTone || "Simple",
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post("/eli5", async (req, res, next) => {
  try {
    const { title = "", content = "", category = "General" } = req.body || {};
    if (!String(content || "").trim()) {
      return res.status(400).json({ error: "Note content is required." });
    }
    const result = await explainLike15WithAI({
      userId: req.user.id,
      title,
      content: String(content).trim(),
      category,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post("/quiz", async (req, res, next) => {
  try {
    const { title = "", content = "", category = "General" } = req.body || {};
    if (!String(content || "").trim()) {
      return res.status(400).json({ error: "Note content is required to generate a quiz." });
    }
    const result = await generateQuizFromNote({
      userId: req.user.id,
      title,
      content: String(content).trim(),
      category,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post("/compare-notes", async (req, res, next) => {
  try {
    const { noteIdA, noteIdB, tone } = req.body || {};
    const notes = await getUserNotes(req.user.id);
    const noteA = notes.find((n) => String(n.id) === String(noteIdA));
    const noteB = notes.find((n) => String(n.id) === String(noteIdB));

    if (!noteA || !noteB || noteA.id === noteB.id) {
      return res.status(400).json({ error: "Please select two distinct notes to compare." });
    }

    const profile = await getUserProfile(req.user.id, req.user.name);
    const result = await compareTwoNotesWithAI({
      userId: req.user.id,
      noteA,
      noteB,
      tone: tone || profile.preferredTone || "Simple",
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post("/study-session", async (req, res, next) => {
  try {
    const ids = Array.isArray(req.body?.noteIds) ? req.body.noteIds : [];
    const notes = await getUserNotes(req.user.id);
    const selectedNotes = notes.filter((n) => ids.includes(n.id)).slice(0, 3);

    if (selectedNotes.length < 2) {
      return res.status(400).json({ error: "Select 2 to 3 notes to start a Study Session." });
    }

    const profile = await getUserProfile(req.user.id, req.user.name);
    const result = await generateStudySessionFromNotes({
      userId: req.user.id,
      selectedNotes,
      tone: profile.preferredTone || "Simple",
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get("/stats", async (req, res, next) => {
  try {
    const [notes, conversations] = await Promise.all([
      getUserNotes(req.user.id),
      getUserConversations(req.user.id),
    ]);
    const summary = await getUserDashboardAnalytics(req.user.id, notes, conversations);
    res.json(summary);
  } catch (err) {
    next(err);
  }
});

router.post("/reset-all", async (req, res, next) => {
  try {
    await resetUserDataRecords(req.user.id, req.user.name || "Student");
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;