import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import {
  listConversations,
  createConversation,
  updateConversation,
  logAiActivity,
} from "../data/store.js";

const router = Router();

router.get("/chat", requireAuth, async (req, res) => {
  try {
    const result = await listConversations(req.userId, { page: 1, limit: 100 });
    const conversations = Array.isArray(result?.conversations) ? result.conversations : [];
    const messages = conversations.flatMap((conv) =>
      Array.isArray(conv.messages)
        ? conv.messages.map((m) => ({ ...m, conversationId: conv.id || conv._id }))
        : []
    );
    return res.json({ messages, history: messages, chats: conversations });
  } catch (err) {
    return res.status(500).json({ error: "Failed to load chat metrics" });
  }
});

router.post("/", requireAuth, async (req, res) => {
  try {
    const message = String(req.body?.message || "").trim();
    const subject = String(req.body?.subject || "AI & Data Science").trim();

    if (!message) {
      return res.status(400).json({ error: "Message is required." });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({ error: "GEMINI_API_KEY is not configured." });
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `You are an AI study tutor for ${subject}. Answer clearly:\n\n${message}`,
                },
              ],
            },
          ],
        }),
      }
    );

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return res.status(502).json({
        error: data?.error?.message || "Gemini API request failed.",
      });
    }

    const reply =
      data?.candidates?.[0]?.content?.parts
        ?.map((p) => p?.text || "")
        .join("")
        .trim() || "No response generated.";

    const existingList = await listConversations(req.userId, { page: 1, limit: 5 });
    const existingConv = Array.isArray(existingList?.conversations)
      ? existingList.conversations[0]
      : null;

    const conv = existingConv || (await createConversation(req.userId, { title: subject, subject }));
    const now = Date.now();
    const prevMsgs = Array.isArray(conv.messages) ? conv.messages : [];
    const nextMsgs = [
      ...prevMsgs,
      { id: `msg_${now}_u`, role: "user", sender: "user", text: message, content: message, timestamp: now },
      { id: `msg_${now}_a`, role: "assistant", sender: "ai", text: reply, content: reply, timestamp: now + 1 },
    ];
    await updateConversation(req.userId, conv.id, { messages: nextMsgs, subject });
    await logAiActivity(req.userId, {
      type: "chat",
      title: message.slice(0, 60),
      category: subject,
      source: "gemini",
      preview: reply.slice(0, 120),
    });

    return res.json({
      reply,
      conversationId: conv.id,
      modelLabel: "Gemini 2.5 Flash",
      usedNotes: false,
      referencedNotes: [],
      relatedNotes: [],
    });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Chat error." });
  }
});

export default router;
