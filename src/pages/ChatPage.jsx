import { useCallback, useEffect, useMemo, useRef, useState } from "react";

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

const OBJECT_CONTAINER_KEYS = [
  "ai-study-buddy-user-v1",
  "user",
  "auth",
  "session",
  "currentUser",
  "authData",
  "profile"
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

function looksLikeToken(value) {
  if (typeof value !== "string") return false;
  const cleaned = stripOuterQuotesAndBearer(value);
  if (
    !cleaned ||
    ["null", "undefined", "true", "false", "[object Object]"].includes(cleaned)
  ) {
    return false;
  }
  if (cleaned.includes(" ") || cleaned.length < 16) {
    return false;
  }
  return true;
}

function extractTokenFromValue(raw) {
  if (!raw || typeof raw !== "string") return "";
  const cleanedRaw = stripOuterQuotesAndBearer(raw);
  if (!cleanedRaw) return "";

  if (cleanedRaw.startsWith("{") || cleanedRaw.startsWith("[")) {
    try {
      const parsed = JSON.parse(cleanedRaw);
      if (parsed && typeof parsed === "object") {
        const candidates = [
          parsed.token,
          parsed.authToken,
          parsed.accessToken,
          parsed.jwt,
          parsed.data?.token,
          parsed.data?.accessToken,
          parsed.user?.token
        ];
        for (const candidate of candidates) {
          if (looksLikeToken(candidate)) {
            return stripOuterQuotesAndBearer(candidate);
          }
        }
      }
      return "";
    } catch {
      return "";
    }
  }

  return looksLikeToken(cleanedRaw) ? cleanedRaw : "";
}

function getAuthToken() {
  const candidates = [];

  for (const store of [window.localStorage, window.sessionStorage]) {
    if (!store) continue;

    for (const key of PRIORITY_TOKEN_KEYS) {
      const val = extractTokenFromValue(store.getItem(key));
      if (val) candidates.push(val);
    }

    for (const key of OBJECT_CONTAINER_KEYS) {
      const val = extractTokenFromValue(store.getItem(key));
      if (val) candidates.push(val);
    }

    for (let i = 0; i < store.length; i += 1) {
      const key = store.key(i);
      if (!key) continue;
      if (/token|auth|jwt|buddy/i.test(key)) {
        const val = extractTokenFromValue(store.getItem(key));
        if (val) candidates.push(val);
      }
    }
  }

  const jwtCandidate = candidates.find((t) => t.split(".").length === 3);
  return jwtCandidate || candidates[0] || "";
}

function buildHeaders() {
  const headers = {
    "Content-Type": "application/json"
  };
  const token = getAuthToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function extractAiReply(payload) {
  if (typeof payload === "string") {
    return payload.trim();
  }
  if (!payload || typeof payload !== "object") {
    return "";
  }

  const directCandidates = [
    payload.reply,
    payload.response,
    payload.message,
    payload.answer,
    payload.text,
    payload.content,
    payload.result,
    payload.output,
    payload.aiResponse,
    payload.data?.reply,
    payload.data?.response,
    payload.data?.message,
    payload.data?.answer,
    payload.data?.text,
    payload.data?.content
  ];

  for (const item of directCandidates) {
    if (typeof item === "string" && item.trim()) {
      return item.trim();
    }
    if (item && typeof item === "object") {
      const nested =
        item.content ?? item.text ?? item.message ?? item.reply ?? item.answer;
      if (typeof nested === "string" && nested.trim()) {
        return nested.trim();
      }
    }
  }

  const listCandidates = [
    payload.messages,
    payload.data?.messages,
    payload.conversation?.messages
  ];
  for (const list of listCandidates) {
    if (Array.isArray(list) && list.length > 0) {
      const lastAssistant = [...list]
        .reverse()
        .find((m) => m?.role === "assistant" || m?.role === "ai" || m?.sender === "ai");
      const target = lastAssistant || list[list.length - 1];
      const text = target?.content ?? target?.text ?? target?.message;
      if (typeof text === "string" && text.trim()) {
        return text.trim();
      }
    }
  }

  return "";
}

async function fetchWithRouteFallback(urls, optionsFactory) {
  let lastResponse = null;
  let lastError = null;

  for (const url of urls) {
    try {
      const res = await fetch(url, optionsFactory(url));
      lastResponse = res;
      if (res.status !== 404) {
        return { res, url };
      }
    } catch (err) {
      lastError = err;
    }
  }

  if (lastResponse) return { res: lastResponse, url: urls[urls.length - 1] };
  throw lastError || new Error("Network request failed");
}

function createMessage(role, content, extra = {}) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    role,
    content,
    timestamp: new Date().toISOString(),
    ...extra
  };
}

export default function ChatPage() {
  const [messages, setMessages] = useState([]);
  const [activeChatUrl, setActiveChatUrl] = useState(POST_CHAT_ENDPOINTS[0]);
  const [input, setInput] = useState("");
  const [subject, setSubject] = useState("AI & Data Science");
  const [sending, setSending] = useState(false);
  const [availableNotes, setAvailableNotes] = useState([]);
  const [selectedNoteIds, setSelectedNoteIds] = useState([]);  const [selectedNoteIds, setSelectedNoteIds] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [authError, setAuthError] = useState(false);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  const canSend = useMemo(
    () => Boolean(input.trim()) && !sending,
    [input, sending]
  );

  const fetchHistory = useCallback(async () => {
    setLoadingHistory(true);
    setErrorMsg("");
    setAuthError(false);
    try {
      const { res } = await fetchWithRouteFallback(HISTORY_ENDPOINTS, () => ({
        method: "GET",
        headers: buildHeaders(),
        credentials: "include"
      }));

      if (!res.ok) {
        if (res.status === 404) {
          setMessages([]);
          return;
        }
        const errBody = await res.json().catch(() => ({}));
        const msg =
          errBody?.error ||
          errBody?.message ||
          (res.status === 401
            ? "Invalid or expired token. Please log out and sign in again."
            : `Failed to load chat history (${res.status})`);
        if (res.status === 401) {
          setAuthError(true);
          setErrorMsg(msg);
          setMessages([]);
          return;
        }
        throw new Error(msg);
      }

      const data = await res.json().catch(() => ({}));
      const rawList = Array.isArray(data)
        ? data
        : Array.isArray(data?.messages)
        ? data.messages
        : Array.isArray(data?.history)
        ? data.history
        : Array.isArray(data?.conversations)
        ? data.conversations
        : [];

      const normalized = rawList.map((item, idx) => ({
        id: item._id || item.id || `hist-${idx}`,
        role: item.role === "assistant" || item.role === "ai" ? "assistant" : "user",
        content: item.content ?? item.text ?? item.message ?? item.title ?? "",
        subject: item.subject || "AI & Data Science",
        timestamp: item.createdAt || item.timestamp || new Date().toISOString()
      }));

      setMessages(normalized);
    } catch (err) {
      setErrorMsg(err?.message || "Unable to load chat history right now.");
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  useEffect(() => {
    let active = true;
    const baseUrl = (import.meta.env.VITE_API_BASE_URL || API_ORIGIN || "").replace(/\/+$/, "");
    fetch(`${baseUrl}/api/notes`, {
      headers: buildHeaders(),
      credentials: "include"
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d) return;
        const raw = Array.isArray(d) ? d : Array.isArray(d?.notes) ? d.notes : Array.isArray(d?.data?.notes) ? d.data.notes : [];
        setAvailableNotes(
          raw.map((n, idx) => ({
            id: String(n.id ?? n._id ?? idx),
            title: String(n.title || "Untitled Note"),
            subject: String(n.subject || n.category || "General"),
            content: String(n.content || "")
          }))
        );
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const toggleNoteSelection = useCallback((noteId) => {
    setSelectedNoteIds((prev) => {
      if (prev.includes(noteId)) return prev.filter((id) => id !== noteId);
      if (prev.length >= 3) return prev;
      return [...prev, noteId];
    });
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const sendPrompt = useCallback(
    async (promptText) => {
      const trimmed = (typeof promptText === "string" ? promptText : input).trim();
      if (!trimmed || sending) return;

      setErrorMsg("");
      setAuthError(false);
      setSending(true);
      if (typeof promptText !== "string") {
        setInput("");
      }

      const userMsg = createMessage("user", trimmed, { subject });
      const chosenNotes = availableNotes.filter((n) => selectedNoteIds.includes(n.id));
      const assistantPlaceholder = createMessage("assistant", "", {
        subject,
        pending: true,
        referencedNotes: chosenNotes.map((n) => ({ id: n.id, title: n.title }))
      });

      setMessages((prev) => [...prev, userMsg, assistantPlaceholder]);

      try {
        const candidateUrls = [
          activeChatUrl,
          ...POST_CHAT_ENDPOINTS.filter((u) => u !== activeChatUrl)
        ];

        const { res, url } = await fetchWithRouteFallback(candidateUrls, () => ({
          method: "POST",
          headers: buildHeaders(),
          credentials: "include",
          body: JSON.stringify({
            message: chosenNotes.length
              ? `${trimmed}\n\n[Use these selected notes: ${chosenNotes.map((n) => `"${n.title}": ${n.content.slice(0, 600)}`).join(" | ")}]`
              : trimmed,
            prompt: trimmed,
            question: trimmed,
            subject,
            selectedNoteIds: chosenNotes.map((n) => n.id)
          })
        }));

        setActiveChatUrl(url);

        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          if (res.status === 401) {
            setAuthError(true);
          }
          throw new Error(
            errBody?.error || errBody?.message || `Chat request failed (${res.status})`
          );
        }

        const contentType = res.headers.get("content-type") || "";
        if (contentType.includes("text/event-stream") && res.body) {
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let streamedText = "";

          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            const chunk = decoder.decode(value, { stream: true });
            const lines = chunk.split("\n");

            for (const line of lines) {
              const cleanLine = line.replace(/^data:\s*/, "").trim();
              if (!cleanLine || cleanLine === "[DONE]") continue;
              try {
                const parsed = JSON.parse(cleanLine);
                const token = extractAiReply(parsed);
                streamedText += token;
              } catch {
                streamedText += cleanLine;
              }
            }

            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantPlaceholder.id
                  ? { ...m, content: streamedText, pending: false }
                  : m
              )
            );
          }
        } else {
          const rawText = await res.text().catch(() => "");
          let parsedData = rawText;
          try {
            parsedData = rawText ? JSON.parse(rawText) : {};
          } catch {
            parsedData = rawText;
          }

          const replyText =
            extractAiReply(parsedData) ||
            (rawText && !rawText.trim().startsWith("{")
              ? rawText.trim()
              : `Response received from ${url}, but no text field found: ${rawText.slice(0, 300)}`);

          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantPlaceholder.id
                ? { ...m, content: String(replyText), pending: false }
                : m
            )
          );
        }
      } catch (err) {
        const message = err?.message || "Failed to get AI response.";
        setErrorMsg(message);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantPlaceholder.id
              ? {
                  ...m,
                  content: `Error: ${message}`,
                  pending: false,
                  isError: true
                }
              : m
          )
        );
      } finally {
        setSending(false);
        inputRef.current?.focus();
      }
    },
    [activeChatUrl, input, sending, subject]
  );

  const handleSubmit = useCallback(
    (e) => {
      e.preventDefault();
      sendPrompt(input);
    },
    [input, sendPrompt]
  );

  const handleClearChat = useCallback(async () => {
    setErrorMsg("");
    try {
      await fetch(activeChatUrl, {
        method: "DELETE",
        headers: buildHeaders(),
        credentials: "include"
      }).catch(() => null);
    } finally {
      setMessages([]);
    }
  }, [activeChatUrl]);

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors">
      <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h1 className="text-xl font-bold tracking-tight">Ask AI Study Buddy</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Ask concepts, generate quizzes, and revise topics with MongoDB persistence.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject / Topic"
              aria-label="Subject or Topic"
              className="w-44 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={handleClearChat}
              disabled={sending || messages.length === 0}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Clear
            </button>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300"
          >
            <span>{errorMsg}</span>
            {authError && (
              <a
                href="/auth"
                className="rounded-lg bg-red-600 px-3 py-1 text-xs font-semibold text-white hover:bg-red-700"
              >
                Go to Sign In
              </a>
            )}
          </div>
        )}

        <div className="flex min-h-[420px] max-h-[62vh] flex-1 flex-col gap-3 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          {loadingHistory ? (
            <div className="my-auto text-center text-sm text-slate-500 dark:text-slate-400">
              Loading conversation history...
            </div>
          ) : messages.length === 0 ? (
            <div className="my-auto flex flex-col items-center gap-4 py-8 text-center">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                Start a study session or pick a quick prompt below:
              </p>
              <div className="grid w-full max-w-2xl grid-cols-1 gap-2 sm:grid-cols-2">
                {DEFAULT_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendPrompt(prompt)}
                    disabled={sending}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-left text-xs leading-relaxed text-slate-700 transition hover:border-indigo-400 hover:bg-indigo-50/50 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:border-indigo-500"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed ${
                      isUser
                        ? "bg-indigo-600 text-white"
                        : msg.isError
                        ? "border border-red-300 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200"
                        : "bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100"
                    }`}
                  >
                    <div className="mb-1 text-[11px] font-semibold opacity-75">
                      {isUser ? "You" : "AI Study Buddy"}
                    </div>
                    {msg.pending && !msg.content ? (
                      <span className="italic opacity-75">Thinking...</span>
                    ) : (
                      <>
                        <div>{msg.content}</div>
                        {!isUser && !msg.isError && Array.isArray(msg.referencedNotes) && msg.referencedNotes.length > 0 && (
                          <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-slate-200/70 pt-2 dark:border-slate-700/70">
                            <span className="text-[11px] font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-300">
                              Referenced Notes:
                            </span>
                            {msg.referencedNotes.map((rn) => (
                              <span
                                key={rn.id}
                                className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-medium text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200"
                              >
                                {rn.title}
                              </span>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Ask using these notes ({selectedNoteIds.length}/3 selected)
            </span>
            {selectedNoteIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedNoteIds([])}
                className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
              >
                Clear selection
              </button>
            )}
          </div>
          {availableNotes.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No saved notes found yet. Create notes on the Notes page to attach up to 3 notes.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {availableNotes.map((n) => {
                const isSel = selectedNoteIds.includes(n.id);
                const isMax = !isSel && selectedNoteIds.length >= 3;
                return (
                  <button
                    key={n.id}
                    type="button"
                    disabled={isMax}
                    onClick={() => toggleNoteSelection(n.id)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      isSel
                        ? "border-indigo-600 bg-indigo-600 text-white"
                        : "border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    }`}
                  >
                    {isSel ? "? " : "+ "}{n.title}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <textarea
            ref={inputRef}
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                if (canSend) sendPrompt(input);
              }
            }}
            placeholder="Ask a study question... (Enter to send, Shift+Enter for new line)"
            className="flex-1 resize-none rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <button
            type="submit"
            disabled={!canSend}
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {sending ? "Sending..." : "Send"}
          </button>
        </form>
      </div>
    </div>
  );
}