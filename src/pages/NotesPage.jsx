import { useCallback, useEffect, useMemo, useState } from "react";

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "https://ai-study-buddy-react-weqs.onrender.com"
).replace(/\/+$/, "");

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

  if (looksLikeToken(cleanedRaw)) {
    return cleanedRaw;
  }
  return "";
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

function normalizeNote(item, index = 0) {
  return {
    id: String(item?._id || item?.id || `note-${index}-${Date.now()}`),
    title: String(item?.title || "Untitled Note"),
    subject: String(item?.subject || item?.topic || item?.category || "General"),
    content: String(item?.content ?? item?.body ?? item?.text ?? ""),
    updatedAt: item?.updatedAt || item?.createdAt || new Date().toISOString()
  };
}

function extractNotesArray(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.notes)) return payload.notes;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.notes)) return payload.data.notes;
  return [];
}

function extractSingleNote(payload) {
  if (!payload || typeof payload !== "object") return null;
  if (payload.note && typeof payload.note === "object") return payload.note;
  if (payload.data && typeof payload.data === "object" && !Array.isArray(payload.data)) {
    return payload.data.note || payload.data;
  }
  return payload;
}

export default function NotesPage() {
  const [notes, setNotes] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [summaryCategory, setSummaryCategory] = useState("General");
  const [categorySummary, setCategorySummary] = useState("");
  const [summarizing, setSummarizing] = useState(false);
  const [flashcardDeck, setFlashcardDeck] = useState(null);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [knownMap, setKnownMap] = useState({});
  const [loadingFlashcards, setLoadingFlashcards] = useState(false);  const [loadingFlashcards, setLoadingFlashcards] = useState(false);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("DBMS");
  const [content, setContent] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");

  const [backendConnected, setBackendConnected] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [authError, setAuthError] = useState(false);

  const checkBackendConnection = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/health`, {
        method: "GET",
        credentials: "include"
      });
      if (res.ok || res.status === 401 || res.status === 403) {
        setBackendConnected(true);
        return true;
      }
      const fallbackRes = await fetch(`${API_BASE_URL}/api/notes`, {
        method: "GET",
        headers: buildHeaders(),
        credentials: "include"
      });
      const ok = fallbackRes.status !== 0 && fallbackRes.status < 502;
      setBackendConnected(ok);
      return ok;
    } catch {
      setBackendConnected(false);
      return false;
    }
  }, []);

  const loadNotes = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    setAuthError(false);

    try {
      const res = await fetch(`${API_BASE_URL}/api/notes`, {
        method: "GET",
        headers: buildHeaders(),
        credentials: "include"
      });

      setBackendConnected(res.status !== 0 && res.status < 502);

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        if (res.status === 401) {
          setAuthError(true);
          setErrorMsg(
            errBody?.error ||
              errBody?.message ||
              "Invalid or expired token. Please sign in again."
          );
          setNotes([]);
          return;
        }
        throw new Error(
          errBody?.error || errBody?.message || `Failed to load notes (${res.status})`
        );
      }

      const data = await res.json().catch(() => []);
      const list = extractNotesArray(data).map((item, idx) =>
        normalizeNote(item, idx)
      );
      setNotes(list);
    } catch (err) {
      setBackendConnected(false);
      setErrorMsg(err?.message || "Unable to load notes from backend.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkBackendConnection();
    loadNotes();
  }, [checkBackendConnection, loadNotes]);

  const resetForm = useCallback(() => {
    setTitle("");
    setSubject("DBMS");
    setContent("");
    setEditingId(null);
  }, []);

  const handleSaveNote = useCallback(
    async (e) => {
      e.preventDefault();
      setErrorMsg("");
      setStatusMsg("");
      setAuthError(false);

      const cleanTitle = title.trim();
      const cleanSubject = subject.trim() || "General";
      const cleanContent = content.trim();

      if (!cleanTitle || !cleanContent) {
        setErrorMsg("Please enter both a note title and note content.");
        return;
      }

      setSaving(true);
      try {
        const isEditing = Boolean(editingId);
        const endpoint = isEditing
          ? `${API_BASE_URL}/api/notes/${encodeURIComponent(editingId)}`
          : `${API_BASE_URL}/api/notes`;
        const method = isEditing ? "PUT" : "POST";

        const res = await fetch(endpoint, {
          method,
          headers: buildHeaders(),
          credentials: "include",
          body: JSON.stringify({
            title: cleanTitle,
            subject: cleanSubject,
            topic: cleanSubject,
            content: cleanContent
          })
        });

        setBackendConnected(res.status !== 0 && res.status < 502);

        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          if (res.status === 401) {
            setAuthError(true);
          }
          throw new Error(
            errBody?.error ||
              errBody?.message ||
              `Failed to save note (${res.status})`
          );
        }

        const savedPayload = await res.json().catch(() => ({}));
        const rawSaved = extractSingleNote(savedPayload);
        const normalizedSaved = normalizeNote(
          {
            ...rawSaved,
            title: rawSaved?.title || cleanTitle,
            subject: rawSaved?.subject || rawSaved?.topic || cleanSubject,
            content: rawSaved?.content ?? rawSaved?.body ?? cleanContent
          },
          0
        );

        if (isEditing) {
          setNotes((prev) =>
            prev.map((n) => (n.id === editingId ? normalizedSaved : n))
          );
          setStatusMsg("Note updated.");
        } else {
          setNotes((prev) => [normalizedSaved, ...prev]);
          setStatusMsg("Note saved to MongoDB.");
        }

        resetForm();
      } catch (err) {
        setErrorMsg(err?.message || "Failed to save note.");
      } finally {
        setSaving(false);
      }
    },
    [content, editingId, resetForm, subject, title]
  );

  const handleEditClick = useCallback((note) => {
    setEditingId(note.id);
    setTitle(note.title);
    setSubject(note.subject);
    setContent(note.content);
    setErrorMsg("");
    setStatusMsg("");
  }, []);

  const handleDeleteNote = useCallback(
    async (noteId) => {
      if (!noteId || deletingId) return;
      setDeletingId(noteId);
      setErrorMsg("");
      setStatusMsg("");

      try {
        const res = await fetch(
          `${API_BASE_URL}/api/notes/${encodeURIComponent(noteId)}`,
          {
            method: "DELETE",
            headers: buildHeaders(),
            credentials: "include"
          }
        );

        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error(
            errBody?.error ||
              errBody?.message ||
              `Failed to delete note (${res.status})`
          );
        }

        setNotes((prev) => prev.filter((n) => n.id !== noteId));
        if (editingId === noteId) {
          resetForm();
        }
        setStatusMsg("Note deleted.");
      } catch (err) {
        setErrorMsg(err?.message || "Failed to delete note.");
      } finally {
        setDeletingId(null);
      }
    },
    [deletingId, editingId, resetForm]
  );

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.subject.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q)
    );
  }, [notes, searchQuery]);

  const NOTES_PER_PAGE = 3;
  const totalPages = Math.max(1, Math.ceil(filteredNotes.length / NOTES_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedNotes = useMemo(() => {
    const start = (safePage - 1) * NOTES_PER_PAGE;
    return filteredNotes.slice(start, start + NOTES_PER_PAGE);
  }, [filteredNotes, safePage]);

  const handleGenerateFlashcards = async (note) => {
    setErrorMsg("");
    setLoadingFlashcards(true);
    try {
      const headers = { "Content-Type": "application/json" };
      const token = localStorage.getItem("token") || localStorage.getItem("authToken") || "";
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`${API_BASE_URL}/api/notes/ai/flashcards`, {
        method: "POST",
        headers,
        credentials: "include",
        body: JSON.stringify({ title: note.title, content: note.content, category: note.subject || "General" })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || data?.message || "Failed to generate flashcards");
      const cards = Array.isArray(data?.flashcards)
        ? data.flashcards
        : Array.isArray(data?.cards)
        ? data.cards
        : [
            { q: `What is the core concept of "${note.title}"?`, a: note.content.slice(0, 220) },
            { q: `Key revision point from ${note.subject || "this note"}?`, a: note.content }
          ];
      setFlashcardDeck({ title: note.title, cards });
      setCardIndex(0);
      setFlipped(false);
      setKnownMap({});
    } catch (err) {
      setErrorMsg(err?.message || "Unable to generate flashcards.");
    } finally {
      setLoadingFlashcards(false);
    }
  };

  const handleSummarizeCategory = async () => {
    setErrorMsg("");
    setSummarizing(true);
    try {
      const targetCat = summaryCategory.trim() || "General";
      const headers = { "Content-Type": "application/json" };
      const token = localStorage.getItem("token") || localStorage.getItem("authToken") || "";
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`${API_BASE_URL}/api/notes/ai/summarize-category`, {
        method: "POST",
        headers,
        credentials: "include",
        body: JSON.stringify({ category: targetCat })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const fallback = notes
          .filter((n) => (n.subject || "General").toLowerCase().includes(targetCat.toLowerCase()))
          .map((n) => `? ${n.title}: ${n.content}`)
          .join("\n");
        if (fallback) {
          setCategorySummary(`Summary for ${targetCat}:\n${fallback}`);
          return;
        }
        throw new Error(data?.error || data?.message || "Failed to summarize category");
      }
      setCategorySummary(data?.summary || data?.result || JSON.stringify(data));
    } catch (err) {
      setErrorMsg(err?.message || "Unable to summarize category.");
    } finally {
      setSummarizing(false);
    }
  };

    const start = (safePage - 1) * NOTES_PER_PAGE;
    return filteredNotes.slice(start, start + NOTES_PER_PAGE);
  }, [filteredNotes, safePage]);

  const handleGenerateFlashcards = async (note) => {
    setErrorMsg("");
    setLoadingFlashcards(true);
    try {
      const headers = { "Content-Type": "application/json" };
      const token = localStorage.getItem("token") || localStorage.getItem("authToken") || "";
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`${API_BASE_URL}/api/notes/ai/flashcards`, {
        method: "POST",
        headers,
        credentials: "include",
        body: JSON.stringify({
          title: note.title,
          content: note.content,
          category: note.subject || "General"
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || data?.message || "Failed to generate flashcards");
      const cards = Array.isArray(data?.flashcards)
        ? data.flashcards
        : Array.isArray(data?.cards)
        ? data.cards
        : [
            { q: `What is the main idea of "${note.title}"?`, a: note.content.slice(0, 220) },
            { q: `Key revision takeaway from ${note.subject || "this note"}?`, a: note.content }
          ];
      setFlashcardDeck({ title: note.title, cards });
      setCardIndex(0);
      setFlipped(false);
      setKnownMap({});
    } catch (err) {
      setErrorMsg(err?.message || "Unable to generate flashcards.");
    } finally {
      setLoadingFlashcards(false);
    }
  };

  const handleSummarizeCategory = async () => {
    setErrorMsg("");
    setSummarizing(true);
    try {
      const targetCat = summaryCategory.trim() || "General";
      const headers = { "Content-Type": "application/json" };
      const token = localStorage.getItem("token") || localStorage.getItem("authToken") || "";
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`${API_BASE_URL}/api/notes/ai/summarize-category`, {
        method: "POST",
        headers,
        credentials: "include",
        body: JSON.stringify({ category: targetCat })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const matchingText = notes
          .filter((n) => (n.subject || "General").toLowerCase().includes(targetCat.toLowerCase()))
          .map((n) => `? ${n.title}: ${n.content}`)
          .join("\n");
        if (matchingText) {
          setCategorySummary(`Summary for ${targetCat}:\n${matchingText}`);
          return;
        }
        throw new Error(data?.error || data?.message || "Failed to summarize category");
      }
      setCategorySummary(data?.summary || data?.result || JSON.stringify(data));
    } catch (err) {
      setErrorMsg(err?.message || "Unable to summarize category.");
    } finally {
      setSummarizing(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h1 className="text-xl font-bold tracking-tight">Study Notes</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Create, search, and manage revision notes persisted in MongoDB Atlas.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                backendConnected
                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                  : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  backendConnected ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
              {backendConnected ? "Backend Connected" : "Backend Disconnected"}
            </span>

            <button
              type="button"
              onClick={() => {
                checkBackendConnection();
                loadNotes();
              }}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Refresh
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

        {statusMsg && (
          <div
            role="status"
            className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
          >
            {statusMsg}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Category Summary:
            </span>
            <input
              type="text"
              value={summaryCategory}
              onChange={(e) => setSummaryCategory(e.target.value)}
              placeholder="Category (e.g., General)"
              className="w-40 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={handleSummarizeCategory}
              disabled={summarizing}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {summarizing ? "Summarizing..." : "Summarize Category"}
            </button>
          </div>
          {categorySummary && (
            <button
              type="button"
              onClick={() => setCategorySummary("")}
              className="text-xs font-medium text-slate-500 hover:underline"
            >
              Dismiss Summary
            </button>
          )}
          {categorySummary && (
            <div className="w-full whitespace-pre-wrap rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 text-xs leading-relaxed text-slate-800 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-slate-200">
              {categorySummary}
            </div>
          )}
        </div>

        {flashcardDeck && Array.isArray(flashcardDeck.cards) && flashcardDeck.cards.length > 0 && (
          <div className="rounded-2xl border border-indigo-300 bg-white p-5 shadow-sm dark:border-indigo-800 dark:bg-slate-900">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold">Flashcards: {flashcardDeck.title}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Card {cardIndex + 1} of {flashcardDeck.cards.length} ? Known:{" "}
                  {Object.values(knownMap).filter((v) => v === "know").length} ? Don&apos;t Know:{" "}
                  {Object.values(knownMap).filter((v) => v === "dont_know").length}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFlashcardDeck(null)}
                className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium dark:border-slate-700"
              >
                Close
              </button>
            </div>
            <div
              onClick={() => setFlipped((f) => !f)}
              className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm dark:border-slate-800 dark:bg-slate-800/70"
            >
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-300">
                {flipped ? "Answer (Click to flip to Question)" : "Question (Click to flip to Answer)"}
              </div>
              <div className="whitespace-pre-wrap font-medium">
                {flipped
                  ? flashcardDeck.cards[cardIndex]?.a || flashcardDeck.cards[cardIndex]?.answer || ""
                  : flashcardDeck.cards[cardIndex]?.q || flashcardDeck.cards[cardIndex]?.question || ""}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setKnownMap((prev) => ({ ...prev, [cardIndex]: "know" }));
                    setFlipped(false);
                    setCardIndex((i) => (i + 1 < flashcardDeck.cards.length ? i + 1 : 0));
                  }}
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  Know
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setKnownMap((prev) => ({ ...prev, [cardIndex]: "dont_know" }));
                    setFlipped(false);
                    setCardIndex((i) => (i + 1 < flashcardDeck.cards.length ? i + 1 : 0));
                  }}
                  className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                >
                  Don&apos;t Know
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={cardIndex === 0}
                  onClick={() => {
                    setFlipped(false);
                    setCardIndex((i) => Math.max(0, i - 1));
                  }}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium disabled:opacity-40 dark:border-slate-700"
                >
                  Prev
                </button>
                <button
                  type="button"
                  disabled={cardIndex >= flashcardDeck.cards.length - 1}
                  onClick={() => {
                    setFlipped(false);
                    setCardIndex((i) => Math.min(flashcardDeck.cards.length - 1, i + 1));
                  }}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium disabled:opacity-40 dark:border-slate-700"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSaveNote}
            className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="text-base font-bold">
              {editingId ? "Edit Note" : "Create New Note"}
            </h2>

            <div className="flex flex-col gap-1">
              <label htmlFor="note-title" className="text-xs font-semibold">
                Title
              </label>
              <input
                id="note-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., DBMS Normalization Quick Notes"
                className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="note-subject" className="text-xs font-semibold">
                Subject / Topic
              </label>
              <input
                id="note-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g., DBMS, AI & Data Science"
                className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="note-content" className="text-xs font-semibold">
                Note Content
              </label>
              <textarea
                id="note-content"
                rows={7}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write key concepts, formulas, or exam revision points..."
                className="resize-y rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving
                  ? "Saving..."
                  : editingId
                  ? "Update Note"
                  : "Save Note"}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold">
                Saved Notes ({filteredNotes.length})
              </h2>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search notes..."
                aria-label="Search notes"
                className="w-56 rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            {loading ? (
              <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                Loading notes...
              </div>
            ) : filteredNotes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 py-12 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
                No notes found. Create your first study note on the left.
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {paginatedNotes.map((note) => (
                  <article
                    key={note.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/60"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="inline-block rounded-md bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                          {note.subject}
                        </span>
                        <h3 className="mt-1 text-base font-bold">{note.title}</h3>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={loadingFlashcards}
                          onClick={() => handleGenerateFlashcards(note)}
                          className="rounded-lg border border-indigo-300 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-50 disabled:opacity-50 dark:border-indigo-800 dark:text-indigo-300 dark:hover:bg-indigo-950/50"
                        >
                          Flashcards
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEditClick(note)}
                          className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200/70 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteNote(note.id)}
                          disabled={deletingId === note.id}
                          className="rounded-lg border border-red-300 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950/50"
                        >
                          {deletingId === note.id ? "Deleting..." : "Delete"}
                        </button>
                      </div>
                    </div>

                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {note.content}
                    </p>
                  </article>
                ))}
                <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
                  <span>
                    Page {safePage} of {totalPages}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="rounded-lg border border-slate-300 px-3 py-1 font-medium disabled:opacity-40 dark:border-slate-700"
                    >
                      Prev
                    </button>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="rounded-lg border border-slate-300 px-3 py-1 font-medium disabled:opacity-40 dark:border-slate-700"
                    >
                      Next
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}