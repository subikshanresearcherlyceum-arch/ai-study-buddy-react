import { Router } from "express";
import { requireAuth } from "../middleware/authMiddleware.js";
import {
  getUserConversations,
  createConversationRecord,
  updateConversationRecord,
  permanentDeleteConversationRecord,
  getUserProfile,
  getUserNotes,
} from "../data/store.js";
import {
  generateChatReply,
  streamChatReply,
  retrieveRelevantNotes,
} from "../services/aiService.js";

const router = Router();
router.use(requireAuth);

router.get("/conversations", async (req, res, next) => {
  try {
    const includeTrash = req.query.trash === "true";
    const conversations = await getUserConversations(req.user.id, { includeTrash });
    res.json({ conversations });
  } catch (err) {
    next(err);
  }
});

router.post("/conversations", async (req, res, next) => {
  try {
    const profile = await getUserProfile(req.user.id, req.user.name);
    const now = Date.now();
    const conv = {
      id: `conv-${now}-${Math.random().toString(36).slice(2, 6)}`,
      userId: req.user.id,
      title: String(req.body?.title || "New Study Chat").trim() || "New Study Chat",
      subject:
        String(req.body?.subject || profile.defaultCategory || "AI & Data Science").trim(),
      deletedAt: null,
      messages: [],
      createdAt: now,
      updatedAt: now,
    };
    const created = await createConversationRecord(conv);
    res.status(201).json({ conversation: created });
  } catch (err) {
    next(err);
  }
});

router.put("/conversations/:id", async (req, res, next) => {
  try {
    const patch = { updatedAt: Date.now() };
    if (req.body?.title !== undefined) {
      const cleanTitle = String(req.body.title).trim();
      if (!cleanTitle) {
        return res.status(400).json({ error: "Conversation title cannot be empty." });
      }
      patch.title = cleanTitle;
    }
    if (Array.isArray(req.body?.messages)) {
      patch.messages = req.body.messages;
    }

    const updated = await updateConversationRecord(req.user.id, req.params.id, patch);
    if (!updated) {
      return res.status(404).json({ error: "Conversation not found." });
    }
    res.json({ conversation: updated });
  } catch (err) {
    next(err);
  }
});

router.post("/conversations/:id/trash", async (req, res, next) => {
  try {
    const updated = await updateConversationRecord(req.user.id, req.params.id, {
      deletedAt: Date.now(),
      updatedAt: Date.now(),
    });
    if (!updated) {
      return res.status(404).json({ error: "Conversation not found." });
    }
    res.json({ conversation: updated });
  } catch (err) {
    next(err);
  }
});

router.post("/conversations/:id/restore", async (req, res, next) => {
  try {
    const updated = await updateConversationRecord(req.user.id, req.params.id, {
      deletedAt: null,
      updatedAt: Date.now(),
    });
    if (!updated) {
      return res.status(404).json({ error: "Conversation not found." });
    }
    res.json({ conversation: updated });
  } catch (err) {
    next(err);
  }
});

router.delete("/conversations/:id", async (req, res, next) => {
  try {
    const removed = await permanentDeleteConversationRecord(req.user.id, req.params.id);
    if (!removed) {
      return res.status(404).json({ error: "Conversation not found." });
    }
    res.json({ deletedId: req.params.id });
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const {
      question,
      messages = [],
      subject,
      tone,
      useNotes = true,
      stream = false,
    } = req.body || {};

    const cleanQuestion = String(question || "").trim();
    if (!cleanQuestion) {
      return res.status(400).json({ error: "Question cannot be empty." });
    }

    const profile = await getUserProfile(req.user.id, req.user.name);
    const activeSubject = subject || profile.defaultCategory || "AI & Data Science";
    const activeTone = tone || profile.preferredTone || "Simple";

    let relevantNotes = [];
    if (useNotes !== false) {
      const userNotes = await getUserNotes(req.user.id);
      relevantNotes = retrieveRelevantNotes(userNotes, cleanQuestion, 2);
    }

    if (stream) {
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      for await (const event of streamChatReply({
        userId: req.user.id,
        question: cleanQuestion,
        messages,
        subject: activeSubject,
        tone: activeTone,
        relevantNotes,
      })) {
        res.write(`data: ${JSON.stringify(event)}\n\n`);
      }
      res.end();
      return;
    }

    const result = await generateChatReply({
      userId: req.user.id,
      question: cleanQuestion,
      messages,
      subject: activeSubject,
      tone: activeTone,
      relevantNotes,
    });

    res.json({
      reply: result.reply,
      usedNotes: result.usedNotes,
      relatedNotes: result.relatedNotes,
      provider: result.provider,
      model: result.model,
      responseTimeMs: result.responseTimeMs,
      tokensUsed: result.tokensUsed,
      timestamp: Date.now(),
    });
  } catch (err) {
    next(err);
  }
});

export default router;