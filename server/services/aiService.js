import { GoogleGenAI } from "@google/genai";

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
const MODEL_CANDIDATES = [
  process.env.GEMINI_MODEL,
  "gemini-2.5-flash",
  "gemini-3.8-flash",
].filter(Boolean);

const ai = GEMINI_API_KEY ? new GoogleGenAI({ apiKey: GEMINI_API_KEY }) : null;

// Short-term per-user cache (5 minutes TTL)
const responseCache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000;

function getCachedValue(userId, key) {
  const fullKey = `${userId}::${key}`;
  const item = responseCache.get(fullKey);
  if (!item) return null;
  if (Date.now() > item.expiresAt) {
    responseCache.delete(fullKey);
    return null;
  }
  return item.value;
}

function setCachedValue(userId, key, value) {
  const fullKey = `${userId}::${key}`;
  responseCache.set(fullKey, { value, expiresAt: Date.now() + CACHE_TTL_MS });
  if (responseCache.size > 400) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
}

export function isGeminiConfigured() {
  return Boolean(GEMINI_API_KEY && GEMINI_API_KEY.trim().length > 0 && ai);
}

function tokenize(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2);
}

export function rankNotesForQuery(notes, question, { subject = "", selectedNoteIds = [] } = {}) {
  const activeNotes = (notes || []).filter((n) => !n.deletedAt && !n.archived);
  const selectedSet = new Set(Array.isArray(selectedNoteIds) ? selectedNoteIds.slice(0, 3) : []);

  if (selectedSet.size > 0) {
    const pinnedSelected = activeNotes.filter((n) => selectedSet.has(n.id));
    if (pinnedSelected.length > 0) {
      return pinnedSelected.slice(0, 3);
    }
  }

  const qTokens = tokenize(question);
  const qLower = String(question || "").toLowerCase();
  const subjLower = String(subject || "").toLowerCase();
  const now = Date.now();
  const weekMs = 7 * 24 * 60 * 60 * 1000;

  const scored = activeNotes
    .map((note) => {
      const titleLower = String(note.title || "").toLowerCase();
      const catLower = String(note.category || "").toLowerCase();
      const contentLower = String(note.content || "").toLowerCase();
      const noteTokens = new Set([...tokenize(note.title), ...tokenize(note.content), ...tokenize(note.category)]);

      let overlap = 0;
      for (const token of qTokens) {
        if (noteTokens.has(token)) {
          overlap += titleLower.includes(token) ? 3.5 : 2.0;
        }
      }

      if (qLower.length > 4 && (titleLower.includes(qLower) || contentLower.includes(qLower))) {
        overlap += 4.0;
      }

      const categoryBonus =
        (subjLower && catLower && (catLower.includes(subjLower) || subjLower.includes(catLower)))
          ? 2.0
          : 0;

      const ageMs = Math.max(0, now - (note.createdAt || now));
      const recencyBonus = Math.max(0, 2.5 * (1 - Math.min(ageMs, weekMs * 4) / (weekMs * 4)));
      const pinnedBonus = note.pinned ? 1.0 : 0;

      const score = overlap + categoryBonus + recencyBonus + pinnedBonus;
      return { note, score, overlap };
    })
    .filter((entry) => entry.overlap > 0 || entry.score >= 3.5)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, 3).map((entry) => entry.note);
}

function buildToneInstruction(tone) {
  switch (tone) {
    case "Detailed":
      return "Explain thoroughly with clear structure, step-by-step reasoning, and concrete examples.";
    case "Exam-focused":
      return "Be concise, structured for exam revision, highlight key definitions/formulas, and include common exam pitfalls.";
    default:
      return "Keep explanations clear, friendly, and easy to understand for a student.";
  }
}

async function generateWithFallback(prompt, systemInstruction) {
  if (!isGeminiConfigured()) {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }

  let lastErr = null;
  for (const model of MODEL_CANDIDATES) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction,
          temperature: 0.5,
        },
      });
      const text = (response?.text || "").trim();
      const tokensUsed =
        Number(response?.usageMetadata?.totalTokenCount) ||
        Math.max(25, Math.round((prompt.length + text.length) / 4));
      if (text) {
        return { text, model, tokensUsed };
      }
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("Gemini generation failed.");
}

export async function generateChatReply({
  userId,
  message,
  history = [],
  subject = "AI & Data Science",
  tone = "Simple",
  useNotes = true,
  notes = [],
  selectedNoteIds = [],
}) {
  const startedAt = Date.now();
  const hasExplicitSelection = Array.isArray(selectedNoteIds) && selectedNoteIds.length > 0;
  const shouldUseNotes = Boolean(useNotes || hasExplicitSelection);

  const matchedNotes = shouldUseNotes
    ? rankNotesForQuery(notes, message, { subject, selectedNoteIds })
    : [];

  const cacheKey = JSON.stringify({
    msg: String(message || "").trim().toLowerCase(),
    subject,
    tone,
    shouldUseNotes,
    noteIds: matchedNotes.map((n) => n.id),
  });

  const cached = getCachedValue(userId, cacheKey);
  if (cached) {
    return {
      ...cached,
      responseTimeMs: Date.now() - startedAt,
      source: `${cached.source} (Cached)`,
    };
  }

  const systemInstruction = [
    "You are AI Study Buddy, a helpful academic tutor.",
    `Subject focus: ${subject}.`,
    buildToneInstruction(tone),
    matchedNotes.length > 0
      ? "Use the provided study notes as primary reference context and explicitly mention which note titles helped answer."
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  const notesContext =
    matchedNotes.length > 0
      ? matchedNotes
          .map((n, idx) => `Note ${idx + 1} — "${n.title}" (${n.category}):\n${String(n.content || "").slice(0, 1200)}`)
          .join("\n\n")
      : "";

  const recentHistory = (Array.isArray(history) ? history : [])
    .slice(-6)
    .map((m) => `${m.sender === "user" ? "Student" : "Tutor"}: ${m.text}`)
    .join("\n");

  const prompt = [
    notesContext ? `Relevant Study Notes:\n${notesContext}\n` : "",
    recentHistory ? `Recent Conversation:\n${recentHistory}\n` : "",
    `Student Question: ${message}`,
  ]
    .filter(Boolean)
    .join("\n");

  const result = await generateWithFallback(prompt, systemInstruction);

  const referencedNotes = matchedNotes.map((n) => ({
    id: n.id,
    title: n.title,
    category: n.category || "General",
  }));

  const payload = {
    reply: result.text,
    usedNotes: referencedNotes.length > 0,
    referencedNotes,
    relatedNotes: referencedNotes,
    modelLabel: result.model,
    source: "Gemini API",
    tokensUsed: result.tokensUsed,
    responseTimeMs: Date.now() - startedAt,
  };

  setCachedValue(userId, cacheKey, payload);
  return payload;
}

export async function improveNoteWithAi({ userId, title, content, category = "General", tone = "Simple" }) {
  const startedAt = Date.now();
  const systemInstruction = `You are an academic note editor. ${buildToneInstruction(tone)} Clean up formatting, keep all factual points intact, and organize with clear bullet points or headings.`;
  const prompt = `Title: ${title}\nCategory: ${category}\n\nNote Content:\n${content}\n\nProvide an improved version of this study note.`;
  const result = await generateWithFallback(prompt, systemInstruction);
  return {
    improvedContent: result.text,
    tokensUsed: result.tokensUsed,
    responseTimeMs: Date.now() - startedAt,
    source: "Gemini API",
  };
}

export async function generateQuizWithAi({ userId, title, content, category = "General" }) {
  const startedAt = Date.now();
  const prompt = `Create 4 multiple-choice study questions based on this note.
Return ONLY valid JSON array with objects having keys: "question", "options" (array of 4 strings), "answer" (exact matching option string), and "explanation".

Title: ${title}
Category: ${category}
Content: ${String(content || "").slice(0, 2500)}`;

  const result = await generateWithFallback(prompt, "You return strict, parseable JSON arrays only.");
  const cleaned = result.text.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/i, "").trim();

  let questions = [];
  try {
    const parsed = JSON.parse(cleaned);
    if (Array.isArray(parsed)) {
      questions = parsed.slice(0, 5);
    }
  } catch {
    questions = [
      {
        question: `What is the main focus of "${title}"?`,
        options: [
          `Core concepts in ${category}`,
          "Unrelated historical trivia",
          "Hardware assembly steps",
          "None of the above",
        ],
        answer: `Core concepts in ${category}`,
        explanation: "Derived from the note title and subject category.",
      },
    ];
  }

  return {
    questions,
    tokensUsed: result.tokensUsed,
    responseTimeMs: Date.now() - startedAt,
    source: "Gemini API",
  };
}

export async function generateFlashcardsWithAi({ title, content, category = "General" }) {
  const startedAt = Date.now();
  const prompt = `Create 8 concise study flashcards from this note for active recall.
Return ONLY valid JSON array of objects with keys: "front" (question or term) and "back" (clear, concise answer).

Title: ${title}
Category: ${category}
Content: ${String(content || "").slice(0, 2800)}`;

  const result = await generateWithFallback(prompt, "You return strict, parseable JSON arrays only.");
  const cleaned = result.text.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/i, "").trim();

  let flashcards = [];
  try {
    const parsed = JSON.parse(cleaned);
    if (Array.isArray(parsed)) {
      flashcards = parsed.slice(0, 10).filter((f) => f?.front && f?.back);
    }
  } catch {
    flashcards = [];
  }

  if (flashcards.length === 0) {
    flashcards = [
      {
        front: `Key summary of ${title}`,
        back: String(content || "").slice(0, 220) || `Review core points of ${title}.`,
      },
    ];
  }

  return {
    flashcards,
    tokensUsed: result.tokensUsed,
    responseTimeMs: Date.now() - startedAt,
    source: "Gemini API",
  };
}

export async function summarizeCategoryNotesWithAi({ category, notes = [], tone = "Simple" }) {
  const startedAt = Date.now();
  const combined = notes
    .slice(0, 12)
    .map((n, i) => `${i + 1}. ${n.title}: ${String(n.content || "").slice(0, 700)}`)
    .join("\n\n");

  const prompt = `Summarize all the following study notes in the "${category}" category into a cohesive, well-structured study guide with key themes and takeaways:\n\n${combined}`;
  const result = await generateWithFallback(prompt, `You are AI Study Buddy. ${buildToneInstruction(tone)}`);

  return {
    summary: result.text,
    noteCount: notes.length,
    tokensUsed: result.tokensUsed,
    responseTimeMs: Date.now() - startedAt,
    source: "Gemini API",
  };
}

export async function explainLike15WithAi({ title, content, category = "General" }) {
  const startedAt = Date.now();
  const prompt = `Explain the following topic clearly like explaining to a 15-year-old student, using everyday analogies:\n\nTitle: ${title}\nCategory: ${category}\nContent: ${String(content || "").slice(0, 2000)}`;
  const result = await generateWithFallback(prompt, "Use clear, relatable examples without jargon.");
  return {
    explanation: result.text,
    tokensUsed: result.tokensUsed,
    responseTimeMs: Date.now() - startedAt,
    source: "Gemini API",
  };
}

export async function compareNotesWithAi({ noteA, noteB }) {
  const startedAt = Date.now();
  const prompt = `Compare these two study notes and highlight key similarities, key differences, and when each applies:

Note 1 — "${noteA.title}" (${noteA.category}):
${String(noteA.content || "").slice(0, 1500)}

Note 2 — "${noteB.title}" (${noteB.category}):
${String(noteB.content || "").slice(0, 1500)}`;

  const result = await generateWithFallback(prompt, "Provide a clear, structured side-by-side comparison.");
  return {
    comparison: result.text,
    tokensUsed: result.tokensUsed,
    responseTimeMs: Date.now() - startedAt,
    source: "Gemini API",
  };
}

export async function runStudySessionWithAi({ notes = [] }) {
  const startedAt = Date.now();
  const joined = notes
    .map((n, idx) => `Note ${idx + 1} (${n.title}):\n${String(n.content || "").slice(0, 1000)}`)
    .join("\n\n");

  const summaryRes = await generateWithFallback(
    `Synthesize these ${notes.length} study notes into a focused study session summary and key revision points:\n\n${joined}`,
    "Be structured, concise, and helpful for exam prep."
  );

  const quizRes = await generateWithFallback(
    `Generate 5 multiple-choice questions testing these notes.
Return ONLY valid JSON array of objects with keys: "question", "options" (4 strings), "answer" (exact option), and "explanation".

${joined}`,
    "Return strict JSON array only."
  );

  const cleaned = quizRes.text.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/i, "").trim();
  let questions = [];
  try {
    const parsed = JSON.parse(cleaned);
    if (Array.isArray(parsed)) questions = parsed.slice(0, 5);
  } catch {
    questions = [];
  }

  return {
    summary: summaryRes.text,
    questions,
    tokensUsed: (summaryRes.tokensUsed || 0) + (quizRes.tokensUsed || 0),
    responseTimeMs: Date.now() - startedAt,
    source: "Gemini API",
  };
}