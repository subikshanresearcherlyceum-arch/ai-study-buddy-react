import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { generateStudyResponse } from "../utils/aiStudyEngine";

const RAW_API_BASE = (
  import.meta.env.VITE_API_URL || "https://ai-study-buddy-react-weqs.onrender.com"
).replace(/\/+$/, "");

const API_ORIGIN = RAW_API_BASE.replace(/\/api$/i, "");

const HISTORY_ENDPOINTS = Array.from(
  new Set([
    `${API_ORIGIN}/api/notes/conversations`,
    `${API_ORIGIN}/api/conversations`
  ])
);

const POST_CHAT_ENDPOINTS = Array.from(
  new Set(
    [
      `${API_ORIGIN}/api/notes/chat`,
      RAW_API_BASE.endsWith("/api") ? `${RAW_API_BASE}/chat` : null,
      `${API_ORIGIN}/api/chat`,
      `${API_ORIGIN}/chat`,
      `${API_ORIGIN}/api/chat/message`,
      `${API_ORIGIN}/api/ai/chat`
    ].filter(Boolean)
  )
);

const DEFAULT_PROMPTS = [
  "Explain 3NF vs BCNF in DBMS in 4 concise bullet points with one small table example.",
  "Create a 5-question multiple choice quiz on React hooks and state management.",
  "Summarize backpressure and async error handling in Node.js and Express.",
  "Give me a quick study plan to revise Data Structures in 3 days."
];

const PRIORITY_TOKEN_KEYS = [
  "ai-study-buddy-token-v1",
  "token",
  "authToken",
  "accessToken",
  "jwt",
  "idToken"
];

function stripOuterQuotesAndBearer(str) {
  let out = String(str || "").trim();
  if (
    (out.startsWith('"') && out.endsWith('"')) ||
    (out.startsWith("'") && out.endsWith("'"))
  ) {
    out = out.slice(1, -1).trim();
  }
  return out.replace(/^Bearer\s+/i, "").trim();
}

function getAuthToken() {
  for (const store of [window.localStorage, window.sessionStorage]) {
    if (!store) continue;
    for (const key of PRIORITY_TOKEN_KEYS) {
      const val = stripOuterQuotesAndBearer(store.getItem(key));
      if (val && val.length >= 16 && !val.includes(" ")) return val;
    }
  }
  return "";
}

function buildHeaders() {
  const headers = { "Content-Type": "application/json" };
  const token = getAuthToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

function scoreNoteRelevance(note, query, pinnedSet) {
  const noteId = String(note._id || note.id || "");
  let score = pinnedSet.has(noteId) ? 50 : 0;

  const tokens = String(query || "")
    .toLowerCase()
    .match(/[a-z0-9]{3,}/g) || [];
  const titleLower = String(note.title || "").toLowerCase();
  const catLower = String(note.subject || note.category || "").toLowerCase();
  const bodyLower = String(note.content || "").toLowerCase();

  for (const tok of tokens) {
    if (titleLower.includes(tok)) score += 6;
    if (catLower.includes(tok)) score += 4;
    if (bodyLower.includes(tok)) score += 2;
  }

  const updated = new Date(note.updatedAt || note.createdAt || 0).getTime();
  if (updated > 0) {
    const ageDays = Math.max(0, (Date.now() - updated) / (1000 * 60 * 60 * 24));
    score += Math.max(0, 5 - Math.floor(ageDays / 7));
  }

  return score;
}

export default function ChatPage() {
  const [notes, setNotes] = useState([]);
  const [pinnedNoteIds, setPinnedNoteIds] = useState([]);
  const [messages, setMessages] = useState([]);
  const [prompt, setPrompt] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingNotes, setLoadingNotes] = useState(true);
  const [wakingServer, setWakingServer] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [feedbackNotice, setFeedbackNotice] = useState("");

  // "Correct this answer" state per message index
  const [correctingIndex, setCorrectingIndex] = useState(null);
  const [correctionText, setCorrectionText] = useState("");
  const [submittingCorrection, setSubmittingCorrection] = useState(false);

  const bottomRef = useRef(null);

  const loadNotesAndHistory = useCallback(async () => {
    setLoadingNotes(true);
    try {
      const notesRes = await fetch(`${API_ORIGIN}/api/notes`, {
        method: "GET",
        headers: buildHeaders(),
        credentials: "include"
      });
      if (notesRes.ok) {
        const data = await notesRes.json().catch(() => ({}));
        const list = Array.isArray(data)
          ? data
          : Array.isArray(data?.notes)
          ? data.notes
          : Array.isArray(data?.data)
          ? data.data
          : [];
        setNotes(
          list.map((item, idx) => ({
            id: String(item?._id ?? item?.id ?? `note-${idx}`),
            title: String(item?.title || "Untitled Note"),
            subject: String(item?.subject || item?.category || "General"),
            content: String(item?.content || ""),
            updatedAt: item?.updatedAt || item?.createdAt || new Date().toISOString()
          }))
        );
      }

      for (const ep of HISTORY_ENDPOINTS) {
        const histRes = await fetch(ep, {
          method: "GET",
          headers: buildHeaders(),
          credentials: "include"
        }).catch(() => null);
        if (histRes && histRes.ok) {
          const histData = await histRes.json().catch(() => ({}));
          const rawMsgs = Array.isArray(histData?.messages)
            ? histData.messages
            : Array.isArray(histData?.conversations?.[0]?.messages)
            ? histData.conversations[0].messages
            : [];
          if (rawMsgs.length > 0) {
            setMessages(
              rawMsgs.slice(-12).map((m, i) => ({
                id: String(m._id || m.id || `hist-${i}`),
                role: m.role === "user" ? "user" : "assistant",
                text: String(m.content || m.text || m.reply || ""),
                citations: Array.isArray(m.citations) ? m.citations : []
              }))
            );
          }
          break;
        }
      }
    } finally {
      setLoadingNotes(false);
    }
  }, []);

  useEffect(() => {
    loadNotesAndHistory();
  }, [loadNotesAndHistory]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const togglePinNote = useCallback((noteId) => {
    setPinnedNoteIds((prev) => {
      if (prev.includes(noteId)) return prev.filter((id) => id !== noteId);
      if (prev.length >= 5) return prev;
      return [...prev, noteId];
    });
  }, []);

  const pinnedNotes = useMemo(
    () => notes.filter((n) => pinnedNoteIds.includes(n.id)),
    [notes, pinnedNoteIds]
  );

  const handleSend = useCallback(
    async (overridePrompt) => {
      const question = String(overridePrompt ?? prompt).trim();
      if (!question || sending) return;

      setErrorMsg("");
      setFeedbackNotice("");
      setSending(true);
      if (!overridePrompt) setPrompt("");

      const userMsg = {
        id: `u-${Date.now()}`,
        role: "user",
        text: question
      };
      setMessages((prev) => [...prev, userMsg]);

      const pinnedSet = new Set(pinnedNoteIds);
      const rankedNotes = [...notes]
        .map((n) => ({ note: n, score: scoreNoteRelevance(n, question, pinnedSet) }))
        .filter((entry) => entry.score > 0 || pinnedSet.has(entry.note.id))
        .sort((a, b) => b.score - a.score)
        .slice(0, 5)
        .map((entry) => entry.note);

      const contextNotes = rankedNotes.length > 0 ? rankedNotes : pinnedNotes;
      const citations = contextNotes.map((n) => ({
        id: n.id,
        title: n.title,
        subject: n.subject,
        excerpt: String(n.content || "").replace(/\s+/g, " ").trim().slice(0, 120)
      }));

      const wakeTimer = window.setTimeout(() => setWakingServer(true), 2500);

      try {
        let aiReply = "";

        for (const ep of POST_CHAT_ENDPOINTS) {
          const res = await fetch(ep, {
            method: "POST",
            headers: buildHeaders(),
            credentials: "include",
            body: JSON.stringify({
              message: question,
              prompt: question,
              selectedNoteIds: pinnedNoteIds,
              notes: contextNotes.map((n) => ({
                id: n.id,
                title: n.title,
                subject: n.subject,
                content: n.content.slice(0, 1200)
              }))
            })
          }).catch(() => null);

          if (!res) continue;
          if (res.status === 429) {
            throw new Error("Rate limit reached. Please wait a few seconds before asking again.");
          }
          if (res.ok) {
            const data = await res.json().catch(() => ({}));
            aiReply =
              data?.reply ||
              data?.response ||
              data?.answer ||
              data?.message?.content ||
              (typeof data?.message === "string" ? data.message : "");
            if (aiReply) break;
          }
        }

        if (!aiReply) {
          const base = generateStudyResponse(
            question,
            contextNotes[0]?.subject || "AI & Data Science"
          );
          const noteAddendum =
            contextNotes.length > 0
              ? `\n\nGrounded in your notes (${contextNotes.map((n) => n.title).join(", ")}):\n${contextNotes
                  .map((n) => `• ${n.title}: ${n.content.slice(0, 140)}`)
                  .join("\n")}`
              : "";
          aiReply = `${base}${noteAddendum}`;
        }

        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            text: aiReply,
            citations
          }
        ]);
      } catch (err) {
        setErrorMsg(err?.message || "Could not complete AI request.");
      } finally {
        window.clearTimeout(wakeTimer);
        setWakingServer(false);
        setSending(false);
      }
    },
    [notes, pinnedNoteIds, pinnedNotes, prompt, sending]
  );

  const handleSubmitCorrection = useCallback(
    async (msg, idx) => {
      const note = correctionText.trim();
      if (!note) return;
      setSubmittingCorrection(true);
      try {
        await fetch(`${API_ORIGIN}/api/ai/feedback`, {
          method: "POST",
          headers: buildHeaders(),
          credentials: "include",
          body: JSON.stringify({
            type: "answer_correction",
            messageId: msg.id,
            originalAnswer: msg.text.slice(0, 600),
            correction: note
          })
        }).catch(() => {});

        const existing = JSON.parse(
          window.localStorage.getItem("ai-study-buddy-corrections") || "[]"
        );
        existing.unshift({
          at: new Date().toISOString(),
          originalAnswer: msg.text.slice(0, 300),
          correction: note
        });
        window.localStorage.setItem(
          "ai-study-buddy-corrections",
          JSON.stringify(existing.slice(0, 25))
        );

        setFeedbackNotice("Thanks! Your correction was saved to improve future study responses.");
        setCorrectingIndex(null);
        setCorrectionText("");
      } finally {
        setSubmittingCorrection(false);
      }
    },
    [correctionText]
  );

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h1 className="text-xl font-bold">Contextual RAG Study Chat</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Pin 1–5 notes below to prioritize them across your entire study session, inspect cited excerpts, or correct answers.
          </p>
        </div>
        <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">
          Pinned Notes: {pinnedNoteIds.length} / 5
        </span>
      </div>

      {wakingServer && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
          Waking up backend server… Render free tier may take a few seconds on first request.
        </div>
      )}

      {errorMsg && (
        <div role="alert" className="rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      {feedbackNotice && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
          {feedbackNotice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Left: Chat with Selected Notes (Pin 1–5 Notes) */}
        <aside className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-1">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">Chat with Selected Notes</h2>
            {pinnedNoteIds.length > 0 && (
              <button
                type="button"
                onClick={() => setPinnedNoteIds([])}
                className="text-xs text-indigo-600 hover:underline dark:text-indigo-400"
              >
                Unpin All
              </button>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Select up to 5 notes to lock into context for all questions in this session.
          </p>

          {loadingNotes ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
              ))}
            </div>
          ) : notes.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 p-4 text-xs text-slate-500 dark:border-slate-700">
              No notes saved yet. Add notes on the Notes page to ground AI answers in your material.
            </p>
          ) : (
            <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
              {notes.map((note) => {
                const isPinned = pinnedNoteIds.includes(note.id);
                const disabled = !isPinned && pinnedNoteIds.length >= 5;
                return (
                  <button
                    key={note.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => togglePinNote(note.id)}
                    className={`w-full rounded-xl border p-2.5 text-left text-xs transition ${
                      isPinned
                        ? "border-indigo-500 bg-indigo-50/70 dark:border-indigo-500 dark:bg-indigo-950/40"
                        : "border-slate-200 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-800 dark:hover:bg-slate-800"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-semibold">
                      <span className="truncate">{note.title}</span>
                      <span className="shrink-0 text-[10px] text-indigo-600 dark:text-indigo-400">
                        {isPinned ? "Pinned ✓" : "+ Pin"}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {note.subject}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Right: Conversation Thread + Prompt Input */}
        <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
          <div className="max-h-[30rem] space-y-4 overflow-y-auto pr-1">
            {messages.length === 0 ? (
              <div className="space-y-3 py-6">
                <p className="text-center text-sm text-slate-500 dark:text-slate-400">
                  Ask a study question or try one of these prompts:
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {DEFAULT_PROMPTS.map((sample, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => handleSend(sample)}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-left text-xs hover:border-indigo-400 dark:border-slate-800 dark:bg-slate-800/70"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg, idx) => (
                <div
                  key={msg.id}
                  className={`rounded-2xl p-3.5 text-sm ${
                    msg.role === "user"
                      ? "ml-auto max-w-[85%] bg-indigo-600 text-white"
                      : "mr-auto max-w-[95%] border border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-100"
                  }`}
                >
                  <div className="whitespace-pre-wrap leading-relaxed">{msg.text}</div>

                  {msg.role === "assistant" &&
                    Array.isArray(msg.citations) &&
                    msg.citations.length > 0 && (
                      <div className="mt-3 border-t border-slate-200 pt-2.5 text-xs dark:border-slate-700">
                        <div className="mb-1.5 font-semibold text-indigo-600 dark:text-indigo-400">
                          Referenced Notes & Excerpts:
                        </div>
                        <div className="space-y-1.5">
                          {msg.citations.map((c) => (
                            <div
                              key={c.id}
                              className="rounded-lg bg-white p-2 text-[11px] dark:bg-slate-900"
                            >
                              <span className="font-semibold">{c.title}</span>{" "}
                              <span className="text-slate-400">({c.subject})</span>
                              {c.excerpt ? ` — “${c.excerpt}...”` : ""}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                  {msg.role === "assistant" && (
                    <div className="mt-2.5 flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCorrectingIndex((curr) => (curr === idx ? null : idx));
                          setCorrectionText("");
                        }}
                        className="self-start text-[11px] font-medium text-slate-500 underline hover:text-indigo-600 dark:text-slate-400"
                      >
                        {correctingIndex === idx ? "Cancel correction" : "Correct this answer"}
                      </button>

                      {correctingIndex === idx && (
                        <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900">
                          <textarea
                            rows={2}
                            value={correctionText}
                            onChange={(e) => setCorrectionText(e.target.value)}
                            placeholder="Share what should be improved or corrected..."
                            className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                          />
                          <button
                            type="button"
                            disabled={submittingCorrection}
                            onClick={() => handleSubmitCorrection(msg, idx)}
                            className="self-end rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                          >
                            {submittingCorrection ? "Saving..." : "Submit Correction"}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="mt-4 flex gap-2 border-t border-slate-200 pt-3 dark:border-slate-800"
          >
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={
                pinnedNotes.length > 0
                  ? `Ask using ${pinnedNotes.length} pinned note(s)...`
                  : "Ask a question about your notes or study topics..."
              }
              aria-label="Study question"
              className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
            />
            <button
              type="submit"
              disabled={sending || !prompt.trim()}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {sending ? "Thinking..." : "Send"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}