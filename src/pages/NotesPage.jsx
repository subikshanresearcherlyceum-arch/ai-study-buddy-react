import { useCallback, useEffect, useMemo, useState } from "react";

const RAW_API_BASE = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  "https://ai-study-buddy-react-weqs.onrender.com"
).replace(/\/+$/, "");

const API_ORIGIN = RAW_API_BASE.replace(/\/api$/i, "");
const NOTES_ENDPOINT = `${API_ORIGIN}/api/notes`;
const NOTES_PER_PAGE = 6;

function getAuthToken() {
  const keys = [
    "ai-study-buddy-token-v1",
    "token",
    "authToken",
    "accessToken",
    "jwt",
    "idToken"
  ];
  for (const store of [window.localStorage, window.sessionStorage]) {
    if (!store) continue;
    for (const key of keys) {
      const raw = store.getItem(key);
      if (!raw) continue;
      let val = raw.trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1).trim();
      }
      val = val.replace(/^Bearer\s+/i, "").trim();
      if (val && val.length >= 16 && !val.includes(" ")) {
        return val;
      }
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

function extractNotesList(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.notes)) return payload.notes;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.notes)) return payload.data.notes;
  return [];
}

function extractSingleNote(payload) {
  if (!payload || typeof payload !== "object") return null;
  if (payload.note && typeof payload.note === "object") return payload.note;
  if (payload.data?.note && typeof payload.data.note === "object") return payload.data.note;
  if (payload.data && typeof payload.data === "object" && !Array.isArray(payload.data)) {
    return payload.data;
  }
  return payload;
}

function normalizeNote(item, idx = 0) {
  return {
    id: String(item?._id ?? item?.id ?? `note-${idx}-${Date.now()}`),
    title: String(item?.title || "Untitled Note"),
    subject: String(item?.subject || item?.category || "General"),
    content: String(item?.content || ""),
    updatedAt: item?.updatedAt || item?.createdAt || new Date().toISOString()
  };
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
  const [loadingFlashcards, setLoadingFlashcards] = useState(false);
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

  const loadNotes = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    setAuthError(false);
    try {
      const res = await fetch(NOTES_ENDPOINT, {
        method: "GET",
        headers: buildHeaders(),
        credentials: "include"
      });

      if (res.status === 401) {
        setAuthError(true);
        setErrorMsg("Session expired or unauthorized. Please sign in again.");
        setNotes([]);
        return;
      }

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.error || errData?.message || `Failed to load notes (${res.status})`);
      }

      const data = await res.json().catch(() => ({}));
      const list = extractNotesList(data).map((item, idx) => normalizeNote(item, idx));
      setNotes(list);
      setBackendConnected(true);
    } catch (err) {
      setBackendConnected(false);
      setErrorMsg(err?.message || "Unable to fetch notes right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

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

  const totalPages = useMemo(
    () => Math.max(1, Math.ceil(filteredNotes.length / NOTES_PER_PAGE)),
    [filteredNotes.length]
  );

  const safePage = useMemo(
    () => Math.min(Math.max(1, currentPage), totalPages),
    [currentPage, totalPages]
  );

  const paginatedNotes = useMemo(() => {
    const start = (safePage - 1) * NOTES_PER_PAGE;
    return filteredNotes.slice(start, start + NOTES_PER_PAGE);
  }, [filteredNotes, safePage]);

  useEffect(() => {
    if (currentPage !== safePage) {
      setCurrentPage(safePage);
    }
  }, [currentPage, safePage]);

  const resetForm = useCallback(() => {
    setTitle("");
    setSubject("DBMS");
    setContent("");
    setEditingId(null);
  }, []);

  const handleSaveNote = useCallback(
    async (e) => {
      e.preventDefault();
      const cleanTitle = title.trim();
      const cleanContent = content.trim();
      const cleanSubject = subject.trim() || "General";

      if (!cleanTitle || !cleanContent) {
        setErrorMsg("Please provide both a note title and content.");
        return;
      }

      setSaving(true);
      setErrorMsg("");
      setStatusMsg("");
      setAuthError(false);

      try {
        const isEditing = Boolean(editingId);
        const url = isEditing ? `${NOTES_ENDPOINT}/${editingId}` : NOTES_ENDPOINT;
        const method = isEditing ? "PUT" : "POST";

        const res = await fetch(url, {
          method,
          headers: buildHeaders(),
          credentials: "include",
          body: JSON.stringify({
            title: cleanTitle,
            subject: cleanSubject,
            category: cleanSubject,
            content: cleanContent
          })
        });

        if (res.status === 401) {
          setAuthError(true);
          throw new Error("Unauthorized. Please sign in again.");
        }

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.error || data?.message || `Failed to save note (${res.status})`);
        }

        const savedRaw = extractSingleNote(data);
        const savedNote = normalizeNote(
          savedRaw && (savedRaw._id || savedRaw.id || savedRaw.title)
            ? savedRaw
            : {
                id: editingId || `local-${Date.now()}`,
                title: cleanTitle,
                subject: cleanSubject,
                content: cleanContent
              }
        );

        setNotes((prev) => {
          if (isEditing) {
            return prev.map((n) => (n.id === editingId ? savedNote : n));
          }
          return [savedNote, ...prev];
        });

        setBackendConnected(true);
        setStatusMsg(isEditing ? "Note updated." : "Note saved.");
        resetForm();
      } catch (err) {
        setErrorMsg(err?.message || "Could not save note.");
      } finally {
        setSaving(false);
      }
    },
    [content, editingId, resetForm, subject, title]
  );

  const handleEditNote = useCallback((note) => {
    setEditingId(note.id);
    setTitle(note.title);
    setSubject(note.subject || "General");
    setContent(note.content);
    setErrorMsg("");
    setStatusMsg("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleDeleteNote = useCallback(
    async (noteId) => {
      setDeletingId(noteId);
      setErrorMsg("");
      setStatusMsg("");
      try {
        const res = await fetch(`${NOTES_ENDPOINT}/${noteId}`, {
          method: "DELETE",
          headers: buildHeaders(),
          credentials: "include"
        });

        if (!res.ok && res.status !== 404) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData?.error || errData?.message || `Delete failed (${res.status})`);
        }

        setNotes((prev) => prev.filter((n) => n.id !== noteId));
        if (editingId === noteId) {
          resetForm();
        }
        setStatusMsg("Note deleted.");
      } catch (err) {
        setErrorMsg(err?.message || "Unable to delete note.");
      } finally {
        setDeletingId(null);
      }
    },
    [editingId, resetForm]
  );

  const handleGenerateFlashcards = useCallback(async (note) => {
    setErrorMsg("");
    setLoadingFlashcards(true);
    try {
      const res = await fetch(`${API_ORIGIN}/api/notes/ai/flashcards`, {
        method: "POST",
        headers: buildHeaders(),
        credentials: "include",
        body: JSON.stringify({
          title: note.title,
          content: note.content,
          category: note.subject || "General"
        })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || data?.message || "Failed to generate flashcards");
      }

      const cards = Array.isArray(data?.flashcards)
        ? data.flashcards
        : Array.isArray(data?.cards)
        ? data.cards
        : [
            {
              q: `What is the core idea of "${note.title}"?`,
              a: note.content.slice(0, 240)
            },
            {
              q: `Key takeaway for ${note.subject || "General"}?`,
              a: note.content
            }
          ];

      setFlashcardDeck({ title: note.title, cards });
      setCardIndex(0);
      setFlipped(false);
      setKnownMap({});
    } catch (err) {
      const fallbackCards = [
        {
          q: `Summary question for "${note.title}"`,
          a: note.content.slice(0, 240)
        },
        {
          q: `Topic review (${note.subject || "General"})`,
          a: note.content
        }
      ];
      setFlashcardDeck({ title: note.title, cards: fallbackCards });
      setCardIndex(0);
      setFlipped(false);
      setKnownMap({});
      setErrorMsg(err?.message || "Using local flashcard deck.");
    } finally {
      setLoadingFlashcards(false);
    }
  }, []);

  const handleSummarizeCategory = useCallback(async () => {
    setErrorMsg("");
    setSummarizing(true);
    const targetCat = summaryCategory.trim() || "General";

    try {
      const res = await fetch(`${API_ORIGIN}/api/notes/ai/summarize-category`, {
        method: "POST",
        headers: buildHeaders(),
        credentials: "include",
        body: JSON.stringify({ category: targetCat })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const matching = notes.filter((n) =>
          (n.subject || "General").toLowerCase().includes(targetCat.toLowerCase())
        );
        if (matching.length > 0) {
          const joined = matching
            .map((n) => `• ${n.title}: ${n.content}`)
            .join("\n");
          setCategorySummary(`Summary for ${targetCat}:\n${joined}`);
          return;
        }
        throw new Error(data?.error || data?.message || "Failed to summarize category");
      }

      setCategorySummary(
        data?.summary || data?.result || JSON.stringify(data, null, 2)
      );
    } catch (err) {
      setErrorMsg(err?.message || "Unable to summarize category.");
    } finally {
      setSummarizing(false);
    }
  }, [notes, summaryCategory]);

  const activeCard = flashcardDeck?.cards?.[cardIndex] || null;
  const totalCards = flashcardDeck?.cards?.length || 0;
  const knownCount = Object.values(knownMap).filter(Boolean).length;

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h1 className="text-xl font-bold tracking-tight">Study Notes</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Create, edit, search, summarize categories, and generate revision flashcards.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium ${
                backendConnected
                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                  : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-current" />
              {backendConnected ? "Connected" : "Offline / Fallback"}
            </span>
            <button
              type="button"
              onClick={loadNotes}
              className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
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
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
            {statusMsg}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <form
            onSubmit={handleSaveNote}
            className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-1"
          >
            <h2 className="text-base font-semibold">
              {editingId ? "Edit Note" : "Add New Note"}
            </h2>

            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Note title"
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />

            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject / Category (e.g. DBMS, OS, AI)"
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />

            <textarea
              rows={6}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write key concepts, definitions, or revision notes..."
              className="resize-none rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
              >
                {saving ? "Saving..." : editingId ? "Update Note" : "Save Note"}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="flex flex-col gap-4 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search notes by title, subject, or content..."
                className="min-w-[220px] flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={summaryCategory}
                  onChange={(e) => setSummaryCategory(e.target.value)}
                  placeholder="Category to summarize"
                  className="w-40 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={handleSummarizeCategory}
                  disabled={summarizing}
                  className="rounded-xl bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-700"
                >
                  {summarizing ? "Summarizing..." : "Summarize Category"}
                </button>
              </div>
            </div>

            {categorySummary && (
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 text-sm text-slate-800 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-slate-200">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-semibold text-indigo-900 dark:text-indigo-200">
                    Category Summary
                  </span>
                  <button
                    type="button"
                    onClick={() => setCategorySummary("")}
                    className="text-xs font-medium text-indigo-700 hover:underline dark:text-indigo-300"
                  >
                    Dismiss
                  </button>
                </div>
                <div className="whitespace-pre-wrap leading-relaxed">{categorySummary}</div>
              </div>
            )}

            {flashcardDeck && activeCard && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold">
                      Flashcards: {flashcardDeck.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Card {cardIndex + 1} of {totalCards} • Marked known: {knownCount}/{totalCards}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFlashcardDeck(null)}
                    className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                  >
                    Close Deck
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setFlipped((f) => !f)}
                  className="w-full rounded-xl border border-dashed border-indigo-300 bg-indigo-50/50 p-5 text-left transition hover:bg-indigo-50 dark:border-indigo-800 dark:bg-indigo-950/30"
                >
                  <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                    {flipped ? "Answer (Click to flip)" : "Question (Click to flip)"}
                  </div>
                  <div className="text-sm whitespace-pre-wrap leading-relaxed">
                    {flipped ? activeCard.a : activeCard.q}
                  </div>
                </button>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCardIndex((i) => Math.max(0, i - 1));
                        setFlipped(false);
                      }}
                      disabled={cardIndex === 0}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium disabled:opacity-40 dark:border-slate-700"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCardIndex((i) => Math.min(totalCards - 1, i + 1));
                        setFlipped(false);
                      }}
                      disabled={cardIndex >= totalCards - 1}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium disabled:opacity-40 dark:border-slate-700"
                    >
                      Next
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setKnownMap((prev) => ({
                        ...prev,
                        [cardIndex]: !prev[cardIndex]
                      }))
                    }
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                      knownMap[cardIndex]
                        ? "bg-emerald-600 text-white"
                        : "border border-emerald-600 text-emerald-700 dark:text-emerald-300"
                    }`}
                  >
                    {knownMap[cardIndex] ? "Known ✓" : "Mark as Known"}
                  </button>
                </div>
              </div>
            )}

            {loading ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                Loading notes...
              </div>
            ) : paginatedNotes.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                No matching notes found.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {paginatedNotes.map((note) => (
                  <article
                    key={note.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div>
                      <div className="mb-1.5 flex items-start justify-between gap-2">
                        <h3 className="text-base font-semibold leading-snug">{note.title}</h3>
                        <span className="shrink-0 rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-medium text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">
                          {note.subject || "General"}
                        </span>
                      </div>
                      <p className="text-sm whitespace-pre-wrap text-slate-600 dark:text-slate-300 line-clamp-4">
                        {note.content}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                      <button
                        type="button"
                        disabled={loadingFlashcards}
                        onClick={() => handleGenerateFlashcards(note)}
                        className="rounded-lg border border-indigo-300 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-50 disabled:opacity-50 dark:border-indigo-800 dark:text-indigo-300 dark:hover:bg-indigo-950/50"
                      >
                        {loadingFlashcards ? "Loading..." : "Flashcards"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEditNote(note)}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === note.id}
                        onClick={() => handleDeleteNote(note.id)}
                        className="rounded-lg border border-red-300 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950/50"
                      >
                        {deletingId === note.id ? "Deleting..." : "Delete"}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {filteredNotes.length > NOTES_PER_PAGE && (
              <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Page {safePage} of {totalPages} ({filteredNotes.length} notes)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium disabled:opacity-40 dark:border-slate-700"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium disabled:opacity-40 dark:border-slate-700"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}