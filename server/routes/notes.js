import { Router } from "express";
import {
  listConversations,
  createConversation,
  updateConversation,
  listNotes,
  getNoteById,
  getUserProfile,
  logAiActivity,
} from "../data/store.js";
import {
  generateChatReply,
  improveNoteWithAi,
  generateQuizWithAi,
  generateFlashcardsWithAi,
  summarizeCategoryNotesWithAi,
  explainLike15WithAi,
  compareNotesWithAi,
  runStudySessionWithAi,
} from "../services/aiService.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);

router.get("/conversations", async (req, res) => {
  try {
    const trash = String(req.query?.trash || "").toLowerCase() === "true";
    const page = Number(req.query?.page) || 1;
    const limit = Number(req.query?.limit) || 20;
    const result = await listConversations(req.userId, { trash, page, limit });
    return res.json({
      conversations: result.conversations,
      pagination: result.pagination,
    });
  } catch (err) {
    console.error("List conversations error:", err);
    return res.status(500).json({ error: "Failed to load conversations." });
  }
});

router.post("/conversations", async (req, res) => {
  try {
    const conv = await createConversation(req.userId, req.body || {});
    return res.status(201).json({ conversation: conv });
  } catch (err) {
    console.error("Create conversation error:", err);
    return res.status(500).json({ error: "Failed to create conversation." });
  }
});

router.put("/conversations/:id", async (req, res) => {
  try {
    const conv = await updateConversation(req.userId, req.params.id, req.body || {});
    if (!conv) return res.status(404).json({ error: "Conversation not found." });
    return res.json({ conversation: conv });
  } catch (err) {
    console.error("Update conversation error:", err);
    return res.status(500).json({ error: "Failed to update conversation." });
  }
});

router.post("/conversations/:id/trash", async (req, res) => {
  try {
    const conv = await updateConversation(req.userId, req.params.id, { deletedAt: Date.now() });
    if (!conv) return res.status(404).json({ error: "Conversation not found." });
    return res.json({ conversation: conv });
  } catch (err) {
    console.error("Trash conversation error:", err);
    return res.status(500).json({ error: "Failed to move conversation to trash." });
  }
});

router.post("/conversations/:id/restore", async (req, res) => {
  try {
    const conv = await updateConversation(req.userId, req.params.id, { deletedAt: null });
    if (!conv) return res.status(404).json({ error: "Conversation not found." });
    return res.json({ conversation: conv });
  } catch (err) {
    console.error("Restore conversation error:", err);
    return res.status(500).json({ error: "Failed to restore conversation." });
  }
});

router.post("/chat", async (req, res) => {
  try {
    const message = String(req.body?.message || "").trim();
    if (!message) {
      return res.status(400).json({ error: "Message is required." });
    }

    const profile = await getUserProfile(req.userId);
    const notesRes = await listNotes(req.userId, { trash: false, page: 1, limit: 100 });
    const subject = String(req.body?.subject || profile.defaultCategory || "AI & Data Science");
    const tone = String(req.body?.tone || profile.preferredTone || "Simple");
    const useNotes = req.body?.useNotes !== false;
    const selectedNoteIds = Array.isArray(req.body?.noteIds) ? req.body.noteIds.slice(0, 3) : [];

    const result = await generateChatReply({
      userId: req.userId,
      message,
      history: req.body?.history || [],
      subject,
      tone,
      useNotes,
      notes: notesRes.notes,
      selectedNoteIds,
    });

    await logAiActivity(req.userId, {
      type: "chat",
      title: message,
      category: subject,
      tone,
      source: result.source,
      preview: result.reply,
      tokensUsed: result.tokensUsed,
      responseTimeMs: result.responseTimeMs,
    });

    return res.json(result);
  } catch (err) {
    console.error("Chat error:", err);
    return res.status(500).json({ error: err?.message || "Failed to generate AI response." });
  }
});

router.post("/ai/improve-note", async (req, res) => {
  try {
    const profile = await getUserProfile(req.userId);
    const tone = String(req.body?.tone || profile.preferredTone || "Simple");
    const result = await improveNoteWithAi({
      userId: req.userId,
      title: String(req.body?.title || "Study Note"),
      content: String(req.body?.content || ""),
      category: String(req.body?.category || "General"),
      tone,
    });

    await logAiActivity(req.userId, {
      type: "improve-note",
      title: String(req.body?.title || "Study Note"),
      category: String(req.body?.category || "General"),
      tone,
      source: result.source,
      preview: result.improvedContent,
      tokensUsed: result.tokensUsed,
      responseTimeMs: result.responseTimeMs,
    });

    return res.json(result);
  } catch (err) {
    console.error("Improve note error:", err);
    return res.status(500).json({ error: err?.message || "Failed to improve note." });
  }
});

router.post("/ai/quiz", async (req, res) => {
  try {
    const result = await generateQuizWithAi({
      userId: req.userId,
      title: String(req.body?.title || "Study Note"),
      content: String(req.body?.content || ""),
      category: String(req.body?.category || "General"),
    });

    await logAiActivity(req.userId, {
      type: "quiz",
      title: String(req.body?.title || "Study Note"),
      category: String(req.body?.category || "General"),
      source: result.source,
      preview: `${result.questions.length} quiz questions generated`,
      quizQuestions: result.questions,
      tokensUsed: result.tokensUsed,
      responseTimeMs: result.responseTimeMs,
    });

    return res.json(result);
  } catch (err) {
    console.error("Quiz error:", err);
    return res.status(500).json({ error: err?.message || "Failed to generate quiz." });
  }
});

router.post("/ai/flashcards", async (req, res) => {
  try {
    const result = await generateFlashcardsWithAi({
      title: String(req.body?.title || "Study Note"),
      content: String(req.body?.content || ""),
      category: String(req.body?.category || "General"),
    });

    await logAiActivity(req.userId, {
      type: "flashcards",
      title: String(req.body?.title || "Study Note"),
      category: String(req.body?.category || "General"),
      source: result.source,
      preview: `${result.flashcards.length} flashcards generated`,
      tokensUsed: result.tokensUsed,
      responseTimeMs: result.responseTimeMs,
    });

    return res.json(result);
  } catch (err) {
    console.error("Flashcards error:", err);
    return res.status(500).json({ error: err?.message || "Failed to generate flashcards." });
  }
});

router.post("/ai/summarize-category", async (req, res) => {
  try {
    const category = String(req.body?.category || "").trim();
    if (!category || category === "All") {
      return res.status(400).json({ error: "Please select a specific category to summarize." });
    }
    const profile = await getUserProfile(req.userId);
    const notesRes = await listNotes(req.userId, { trash: false, page: 1, limit: 100 });
    const categoryNotes = notesRes.notes.filter((n) => !n.archived && n.category === category);

    if (categoryNotes.length === 0) {
      return res.status(400).json({ error: `No active notes found in category "${category}".` });
    }

    const result = await summarizeCategoryNotesWithAi({
      category,
      notes: categoryNotes,
      tone: profile.preferredTone || "Simple",
    });

    await logAiActivity(req.userId, {
      type: "summarize-category",
      title: `Category Summary: ${category}`,
      category,
      source: result.source,
      preview: result.summary,
      tokensUsed: result.tokensUsed,
      responseTimeMs: result.responseTimeMs,
    });

    return res.json(result);
  } catch (err) {
    console.error("Summarize category error:", err);
    return res.status(500).json({ error: err?.message || "Failed to summarize category." });
  }
});

router.post("/ai/eli5", async (req, res) => {
  try {
    const result = await explainLike15WithAi({
      title: String(req.body?.title || "Study Note"),
      content: String(req.body?.content || ""),
      category: String(req.body?.category || "General"),
    });

    await logAiActivity(req.userId, {
      type: "eli5",
      title: String(req.body?.title || "Study Note"),
      category: String(req.body?.category || "General"),
      source: result.source,
      preview: result.explanation,
      tokensUsed: result.tokensUsed,
      responseTimeMs: result.responseTimeMs,
    });

    return res.json(result);
  } catch (err) {
    console.error("ELI5 error:", err);
    return res.status(500).json({ error: err?.message || "Failed to generate explanation." });
  }
});

router.post("/ai/compare-notes", async (req, res) => {
  try {
    const noteA = await getNoteById(req.userId, req.body?.noteIdA);
    const noteB = await getNoteById(req.userId, req.body?.noteIdB);
    if (!noteA || !noteB) {
      return res.status(404).json({ error: "One or both selected notes were not found." });
    }

    const result = await compareNotesWithAi({ noteA, noteB });
    await logAiActivity(req.userId, {
      type: "compare",
      title: `${noteA.title} vs ${noteB.title}`,
      category: noteA.category || "General",
      source: result.source,
      preview: result.comparison,
      tokensUsed: result.tokensUsed,
      responseTimeMs: result.responseTimeMs,
    });

    return res.json(result);
  } catch (err) {
    console.error("Compare notes error:", err);
    return res.status(500).json({ error: err?.message || "Failed to compare notes." });
  }
});

router.post("/ai/study-session", async (req, res) => {
  try {
    const ids = Array.isArray(req.body?.noteIds) ? req.body.noteIds.slice(0, 3) : [];
    if (ids.length < 2) {
      return res.status(400).json({ error: "Select 2 to 3 notes for a Study Session." });
    }

    const found = [];
    for (const id of ids) {
      const n = await getNoteById(req.userId, id);
      if (n) found.push(n);
    }
    if (found.length < 2) {
      return res.status(404).json({ error: "Selected notes not found." });
    }

    const result = await runStudySessionWithAi({ notes: found });
    await logAiActivity(req.userId, {
      type: "study-session",
      title: found.map((n) => n.title).join(" + "),
      category: found[0].category || "General",
      source: result.source,
      preview: result.summary,
      quizQuestions: result.questions,
      tokensUsed: result.tokensUsed,
      responseTimeMs: result.responseTimeMs,
    });

    return res.json(result);
  } catch (err) {
    console.error("Study session error:", err);
    return res.status(500).json({ error: err?.message || "Failed to run Study Session." });
  }
});

export default router;