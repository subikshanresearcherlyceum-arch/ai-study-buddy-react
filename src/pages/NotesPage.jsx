import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  explainNoteDifference,
  generateNoteSummary,
  generateQuestionBank,
  generateStudyPlan
} from "../utils/aiStudyEngine";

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

function buildFallbackFlashcards(note) {
  const text = String(note?.content || "").trim();
  const sentences = text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const cards = [];
  for (let i = 0; i < 8; i += 1) {
    const line = sentences[i % Math.max(1, sentences.length)] || text || "Core concept review";
    cards.push({
      q: `Concept Check #${i + 1} (${note.title}): What key idea is covered here?`,
      a: line.slice(0, 260)
    });
  }
  return cards;
}

export default function NotesPage() {
  const [notes, setNotes] = useState([]);
  const [trashedNotes, setTrashedNotes] = useState([]);
  const [viewMode, setViewMode] = useState("active"); // "active" | "trash"
  const [currentPage, setCurrentPage] = useState(1);

  // Category summary & AI study tools
  const [summaryCategory, setSummaryCategory] = useState("General");
  const [categorySummary, setCategorySummary] = useState("");
  const [summarizing, setSummarizing] = useState(false);

  const [studyDays, setStudyDays] = useState(3);
  const [studyPlan, setStudyPlan] = useState(null);

  const [questionBank, setQuestionBank] = useState([]);
  const [mcqAnswers, setMcqAnswers] = useState({});
  const [revealedShort, setRevealedShort] = useState({});

  const [compareNoteAId, setCompareNoteAId] = useState("");
  const [compareNoteBId, setCompareNoteBId] = useState("");
  const [comparisonResult, setComparisonResult] = useState(null);

  // Flashcards
  const [flashcardDeck, setFlashcardDeck] = useState(null);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [knownMap, setKnownMap] = useState({});
  const [loadingFlashcards, setLoadingFlashcards] = useState(false);

  // Note form & selection
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("DBMS");
  const [content, setContent] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkCategory, setBulkCategory] = useState("Revision");

  // Status & UI
  const [backendConnected, setBackendConnected] = useState(true);
  const [wakingServer, setWakingServer] = useState(false);
  const [lastSynced, setLastSynced] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [authError, setAuthError] = useState(false);

  const searchInputRef = useRef(null);

  const loadNotes = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    setAuthError(false);
    setWakingServer(false);

    const wakeTimer = window.setTimeout(() => {
      setWakingServer(true);
    }, 2500);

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

      if (res.status === 429) {
        throw new Error("Rate limit reached. Please wait a moment and try again.");
      }

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(
          errData?.error || errData?.message || `Failed to load notes (${res.status})`
        );
      }

      const data = await res.json().catch(() => ({}));
      const list = extractNotesList(data).map((item, idx) => normalizeNote(item, idx));
      setNotes(list);
      setBackendConnected(true);
      setLastSynced(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    } catch (err) {
      setBackendConnected(false);
      setErrorMsg(err?.message || "Unable to fetch notes right now.");
    } finally {
      window.clearTimeout(wakeTimer);
      setWakingServer(false);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  useEffect(() => {
    if (notes.length >= 2) {
      setCompareNoteAId((prev) => prev || notes[0].id);
      setCompareNoteBId((prev) => prev || notes[1].id);
    } else if (notes.length === 1) {
      setCompareNoteAId((prev) => prev || notes[0].id);
    }
  }, [notes]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "Escape") {
        setFlashcardDeck(null);
        setStudyPlan(null);
        setComparisonResult(null);
        setCategorySummary("");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const categories = useMemo(() => {
    const set = new Set(["General"]);
    for (const n of notes) {
      if (n.subject) set.add(n.subject);
    }
    return Array.from(set);
  }, [notes]);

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
        if (res.status === 429) {
          throw new Error("Rate limit reached. Please wait a moment before saving.");
        }

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(
            data?.error || data?.message || `Failed to save note (${res.status})`
          );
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

        setNotes((prev) =>
          isEditing ? prev.map((n) => (n.id === editingId ? savedNote : n)) : [savedNote, ...prev]
        );
        setBackendConnected(true);
        setLastSynced(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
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
    setViewMode("active");
    setEditingId(note.id);
    setTitle(note.title);
    setSubject(note.subject || "General");
    setContent(note.content);
    setErrorMsg("");
    setStatusMsg("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  // Optimistic delete with Trash move + server rollback on failure
  const handleDeleteNote = useCallback(
    async (noteId) => {
      const target = notes.find((n) => n.id === noteId);
      if (!target) return;

      setDeletingId(noteId);
      setErrorMsg("");
      setStatusMsg("");

      const previousNotes = notes;
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
      setTrashedNotes((prev) => [{ ...target, deletedAt: new Date().toISOString() }, ...prev]);
      setSelectedIds((prev) => prev.filter((id) => id !== noteId));

      try {
        const res = await fetch(`${NOTES_ENDPOINT}/${noteId}`, {
          method: "DELETE",
          headers: buildHeaders(),
          credentials: "include"
        });

        if (!res.ok && res.status !== 404) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(
            errData?.error || errData?.message || `Delete failed (${res.status})`
          );
        }

        if (editingId === noteId) {
          resetForm();
        }
        setStatusMsg(`Moved "${target.title}" to Trash.`);
      } catch (err) {
        setNotes(previousNotes);
        setTrashedNotes((prev) => prev.filter((n) => n.id !== noteId));
        setErrorMsg(err?.message || "Unable to delete note; restored to list.");
      } finally {
        setDeletingId(null);
      }
    },
    [editingId, notes, resetForm]
  );

  const handleRestoreFromTrash = useCallback((noteId) => {
    setTrashedNotes((prev) => {
      const item = prev.find((n) => n.id === noteId);
      if (item) {
        const { deletedAt, ...restored } = item;
        setNotes((curr) => [restored, ...curr]);
        setStatusMsg(`Restored "${restored.title}" from Trash.`);
      }
      return prev.filter((n) => n.id !== noteId);
    });
  }, []);

  const handlePermanentDeleteTrash = useCallback((noteId) => {
    setTrashedNotes((prev) => prev.filter((n) => n.id !== noteId));
    setStatusMsg("Permanently removed item from Trash.");
  }, []);

  const toggleSelectNote = useCallback((noteId) => {
    setSelectedIds((prev) =>
      prev.includes(noteId) ? prev.filter((id) => id !== noteId) : [...prev, noteId]
    );
  }, []);

  const handleBulkDelete = useCallback(async () => {
    if (selectedIds.length === 0) return;
    for (const id of [...selectedIds]) {
      await handleDeleteNote(id);
    }
    setSelectedIds([]);
  }, [handleDeleteNote, selectedIds]);

  const handleBulkRecategorize = useCallback(() => {
    if (selectedIds.length === 0) return;
    const targetCat = bulkCategory.trim() || "General";
    setNotes((prev) =>
      prev.map((n) => (selectedIds.includes(n.id) ? { ...n, subject: targetCat } : n))
    );
    setStatusMsg(`Updated ${selectedIds.length} note(s) to "${targetCat}".`);
    setSelectedIds([]);
  }, [bulkCategory, selectedIds]);

  const handleBulkSummarize = useCallback(() => {
    if (selectedIds.length === 0) return;
    const chosen = notes.filter((n) => selectedIds.includes(n.id));
    const combined = chosen.map((n) => generateNoteSummary(n)).join("\n\n");
    setCategorySummary(combined);
    setStatusMsg(`Generated combined summary for ${chosen.length} selected note(s).`);
  }, [notes, selectedIds]);

  const handleExportMarkdown = useCallback(() => {
    const targetCat = summaryCategory.trim() || "All";
    const list =
      targetCat === "All"
        ? notes
        : notes.filter(
            (n) => (n.subject || "General").toLowerCase() === targetCat.toLowerCase()
          );
    const md = [
      `# AI Study Buddy Export (${targetCat})`,
      `Exported: ${new Date().toLocaleString()}`,
      "",
      ...list.flatMap((n) => [
        `## ${n.title} (${n.subject || "General"})`,
        "",
        n.content || "",
        ""
      ])
    ].join("\n");

    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ai-study-buddy-${targetCat.toLowerCase().replace(/\s+/g, "-")}.md`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg(`Exported ${list.length} note(s) as Markdown.`);
  }, [notes, summaryCategory]);

  const handleDownloadBackupJson = useCallback(() => {
    const payload = {
      exportedAt: new Date().toISOString(),
      activeNotesCount: notes.length,
      trashCount: trashedNotes.length,
      notes,
      trash: trashedNotes
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8"
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ai-study-buddy-backup.json";
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg("Downloaded full notes backup (.json).");
  }, [notes, trashedNotes]);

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
          category: note.subject || "General",
          count: 8
        })
      });

      const data = await res.json().catch(() => ({}));
      const rawCards = Array.isArray(data?.flashcards)
        ? data.flashcards
        : Array.isArray(data?.cards)
        ? data.cards
        : [];

      const cards =
        res.ok && rawCards.length > 0 ? rawCards : buildFallbackFlashcards(note);

      setFlashcardDeck({ sourceNote: note, title: note.title, cards });
      setCardIndex(0);
      setFlipped(false);
      setKnownMap({});
    } catch {
      setFlashcardDeck({
        sourceNote: note,
        title: note.title,
        cards: buildFallbackFlashcards(note)
      });
      setCardIndex(0);
      setFlipped(false);
      setKnownMap({});
    } finally {
      setLoadingFlashcards(false);
    }
  }, []);

  const handleShuffleFlashcards = useCallback(() => {
    setFlashcardDeck((prev) => {
      if (!prev || !Array.isArray(prev.cards)) return prev;
      const copy = [...prev.cards];
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return { ...prev, cards: copy };
    });
    setCardIndex(0);
    setFlipped(false);
    setKnownMap({});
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
      if (res.ok && (data?.summary || data?.result)) {
        setCategorySummary(data.summary || data.result);
        return;
      }

      const matching = notes.filter((n) =>
        (n.subject || "General").toLowerCase().includes(targetCat.toLowerCase())
      );
      const sourceList = matching.length > 0 ? matching : notes;
      const joined = sourceList.map((n) => generateNoteSummary(n)).join("\n\n");
      setCategorySummary(`Summary for ${targetCat}:\n\n${joined}`);
    } catch (err) {
      setErrorMsg(err?.message || "Unable to summarize category.");
    } finally {
      setSummarizing(false);
    }
  }, [notes, summaryCategory]);

  const handleCreateStudyPlan = useCallback(() => {
    const plan = generateStudyPlan(notes, summaryCategory, studyDays);
    setStudyPlan(plan);
  }, [notes, studyDays, summaryCategory]);

  const handleCreateQuestionBank = useCallback(() => {
    const bank = generateQuestionBank(notes, summaryCategory, 6);
    setQuestionBank(bank);
    setMcqAnswers({});
    setRevealedShort({});
  }, [notes, summaryCategory]);

  const handleCompareTwoNotes = useCallback(() => {
    const a = notes.find((n) => n.id === compareNoteAId);
    const b = notes.find((n) => n.id === compareNoteBId);
    setComparisonResult(explainNoteDifference(a, b));
  }, [compareNoteAId, compareNoteBId, notes]);

  const activeCard = flashcardDeck?.cards?.[cardIndex] || null;
  const totalCards = flashcardDeck?.cards?.length || 0;
  const knownCount = Object.values(knownMap).filter(Boolean).length;

  const mcqQuestions = questionBank.filter((q) => q.type === "mcq");
  const mcqCorrectCount = mcqQuestions.reduce(
    (acc, q) => (mcqAnswers[q.id] === q.answerIndex ? acc + 1 : acc),
    0
  );

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h1 className="text-xl font-bold tracking-tight">Study Notes & AI Studio</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Notes, flashcards, study plans, question bank, comparisons, and exports. Press{" "}
              <kbd className="rounded border border-slate-300 px-1.5 py-0.5 text-xs dark:border-slate-700">
                Ctrl+K
              </kbd>{" "}
              to search.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium ${
                backendConnected
                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                  : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-current" />
              {backendConnected ? "Connected" : "Offline / Fallback"}
              {lastSynced ? ` · ${lastSynced}` : ""}
            </span>

            <button
              type="button"
              onClick={() => setViewMode((m) => (m === "active" ? "trash" : "active"))}
              className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {viewMode === "active" ? `Trash (${trashedNotes.length})` : "Back to Notes"}
            </button>

            <button
              type="button"
              onClick={handleExportMarkdown}
              className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Export .MD
            </button>

            <button
              type="button"
              onClick={handleDownloadBackupJson}
              className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Backup JSON
            </button>

            <button
              type="button"
              onClick={loadNotes}
              className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Refresh
            </button>
          </div>
        </div>

        {wakingServer && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
            Waking up server… Render free tier may take a few seconds on initial load.
          </div>
        )}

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

        {viewMode === "trash" ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 text-base font-semibold">Trash ({trashedNotes.length})</h2>
            {trashedNotes.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                Trash is empty. Deleted notes appear here before permanent removal.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {trashedNotes.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800"
                  >
                    <div>
                      <h3 className="font-semibold">{item.title}</h3>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                        {item.content}
                      </p>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => handleRestoreFromTrash(item.id)}
                        className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        Restore
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePermanentDeleteTrash(item.id)}
                        className="rounded-lg border border-red-300 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-300"
                      >
                        Delete Forever
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Left Column: Note Form + AI Study Tools */}
            <div className="flex flex-col gap-5 lg:col-span-1">
              <form
                onSubmit={handleSaveNote}
                className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <h2 className="text-base font-semibold">
                  {editingId ? "Edit Note" : "Add New Note"}
                </h2>

                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Note title"
                  aria-label="Note title"
                  className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />

                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Subject / Category (e.g. DBMS, OS, AI)"
                  aria-label="Subject or Category"
                  className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />

                <textarea
                  rows={5}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Write key concepts, definitions, or revision notes..."
                  aria-label="Note content"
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

              {/* Smart Study Plan & Question Bank */}
              <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <h2 className="text-base font-semibold">Study Plan & Question Bank</h2>
                <div className="flex items-center gap-2">
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Days:
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={14}
                    value={studyDays}
                    onChange={(e) => setStudyDays(Number(e.target.value) || 3)}
                    aria-label="Number of study plan days"
                    className="w-20 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                  <button
                    type="button"
                    onClick={handleCreateStudyPlan}
                    className="flex-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    Generate Study Plan
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleCreateQuestionBank}
                  className="rounded-xl border border-indigo-300 bg-indigo-50/60 px-3 py-2 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-200"
                >
                  Generate Question Bank (MCQ + Short Answer)
                </button>
              </div>

              {/* Explain Difference (2 Notes) */}
              {notes.length >= 2 && (
                <div className="flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <h2 className="text-base font-semibold">Explain Difference (2 Notes)</h2>
                  <select
                    value={compareNoteAId}
                    onChange={(e) => setCompareNoteAId(e.target.value)}
                    aria-label="First note to compare"
                    className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  >
                    {notes.map((n) => (
                      <option key={n.id} value={n.id}>
                        Note A: {n.title}
                      </option>
                    ))}
                  </select>
                  <select
                    value={compareNoteBId}
                    onChange={(e) => setCompareNoteBId(e.target.value)}
                    aria-label="Second note to compare"
                    className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  >
                    {notes.map((n) => (
                      <option key={n.id} value={n.id}>
                        Note B: {n.title}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleCompareTwoNotes}
                    className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-700"
                  >
                    Compare Notes
                  </button>
                </div>
              )}
            </div>

            {/* Right Column: Search, Summary, Study Plan, Question Bank, Flashcards & Notes */}
            <div className="flex flex-col gap-4 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Search notes by title, subject, or content..."
                  aria-label="Search notes"
                  className="min-w-[220px] flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    list="note-categories"
                    value={summaryCategory}
                    onChange={(e) => setSummaryCategory(e.target.value)}
                    placeholder="Category"
                    aria-label="Category for summary or study plan"
                    className="w-36 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                  <datalist id="note-categories">
                    {categories.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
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

              {/* Bulk Actions Toolbar */}
              {selectedIds.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/70 px-4 py-2.5 text-xs dark:border-indigo-900 dark:bg-indigo-950/40">
                  <span className="font-semibold text-indigo-900 dark:text-indigo-200">
                    {selectedIds.length} note(s) selected
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleBulkSummarize}
                      className="rounded-lg bg-indigo-600 px-2.5 py-1 font-semibold text-white hover:bg-indigo-700"
                    >
                      Combined Summary
                    </button>
                    <input
                      type="text"
                      value={bulkCategory}
                      onChange={(e) => setBulkCategory(e.target.value)}
                      placeholder="New category"
                      aria-label="Bulk category name"
                      className="w-28 rounded-lg border border-slate-300 bg-white px-2 py-1 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={handleBulkRecategorize}
                      className="rounded-lg border border-indigo-400 px-2.5 py-1 font-medium text-indigo-800 dark:text-indigo-200"
                    >
                      Move Category
                    </button>
                    <button
                      type="button"
                      onClick={handleBulkDelete}
                      className="rounded-lg bg-red-600 px-2.5 py-1 font-semibold text-white hover:bg-red-700"
                    >
                      Delete Selected
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedIds([])}
                      className="text-slate-600 underline dark:text-slate-300"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              )}

              {/* Category / Bulk Summary Output */}
              {categorySummary && (
                <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 text-sm dark:border-indigo-900 dark:bg-indigo-950/40">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-semibold text-indigo-900 dark:text-indigo-200">
                      Summary Output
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

              {/* Smart Study Plan Output */}
              {Array.isArray(studyPlan) && studyPlan.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-sm font-bold">
                      {studyPlan.length}-Day Revision Plan ({summaryCategory || "General"})
                    </h3>
                    <button
                      type="button"
                      onClick={() => setStudyPlan(null)}
                      className="text-xs font-medium text-slate-500 hover:underline"
                    >
                      Close
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {studyPlan.map((dayItem) => (
                      <div
                        key={dayItem.day}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/60"
                      >
                        <div className="font-bold text-indigo-600 dark:text-indigo-400">
                          Day {dayItem.day}
                        </div>
                        <div className="mt-0.5 font-semibold">{dayItem.focus}</div>
                        <ul className="mt-2 list-disc space-y-1 pl-4 text-slate-600 dark:text-slate-300">
                          {dayItem.tasks.map((t, i) => (
                            <li key={i}>{t}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Compare Notes Output */}
              {comparisonResult && (
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-sm font-bold">{comparisonResult.title}</h3>
                    <button
                      type="button"
                      onClick={() => setComparisonResult(null)}
                      className="text-xs font-medium text-slate-500 hover:underline"
                    >
                      Close
                    </button>
                  </div>
                  <div className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {comparisonResult.comparisonText}
                  </div>
                </div>
              )}

              {/* Question Bank Output */}
              {questionBank.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold">
                        Question Bank ({questionBank.length} questions)
                      </h3>
                      {mcqQuestions.length > 0 && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          MCQ Score: {mcqCorrectCount} / {mcqQuestions.length}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setQuestionBank([])}
                      className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs dark:border-slate-700"
                    >
                      Close
                    </button>
                  </div>

                  <div className="space-y-3">
                    {questionBank.map((q, idx) => (
                      <div
                        key={q.id}
                        className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
                      >
                        <div className="font-semibold">
                          Q{idx + 1}. {q.question}
                        </div>

                        {q.type === "mcq" ? (
                          <div className="mt-2 space-y-1.5">
                            {q.options.map((opt, optIdx) => {
                              const picked = mcqAnswers[q.id] === optIdx;
                              const isCorrect = optIdx === q.answerIndex;
                              return (
                                <button
                                  key={optIdx}
                                  type="button"
                                  onClick={() =>
                                    setMcqAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                                  }
                                  className={`block w-full rounded-lg border px-3 py-1.5 text-left transition ${
                                    picked
                                      ? isCorrect
                                        ? "border-emerald-600 bg-emerald-50 font-semibold text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200"
                                        : "border-red-500 bg-red-50 text-red-900 dark:bg-red-950/50 dark:text-red-200"
                                      : "border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                                  }`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                            {typeof mcqAnswers[q.id] === "number" && (
                              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                                {q.explanation}
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="mt-2">
                            <button
                              type="button"
                              onClick={() =>
                                setRevealedShort((prev) => ({
                                  ...prev,
                                  [q.id]: !prev[q.id]
                                }))
                              }
                              className="rounded-lg border border-indigo-300 px-2.5 py-1 text-[11px] font-medium text-indigo-700 dark:border-indigo-800 dark:text-indigo-300"
                            >
                              {revealedShort[q.id] ? "Hide Sample Answer" : "Show Sample Answer"}
                            </button>
                            {revealedShort[q.id] && (
                              <p className="mt-2 rounded-lg bg-slate-50 p-2 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                                {q.sampleAnswer}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Interactive Flashcards Deck */}
              {flashcardDeck && activeCard && (
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold">
                        Flashcards: {flashcardDeck.title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Card {cardIndex + 1} of {totalCards} · Known: {knownCount}/{totalCards}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleShuffleFlashcards}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                      >
                        Shuffle
                      </button>
                      {flashcardDeck.sourceNote && (
                        <button
                          type="button"
                          onClick={() => handleGenerateFlashcards(flashcardDeck.sourceNote)}
                          className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                        >
                          Regenerate
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setFlashcardDeck(null)}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                      >
                        Close
                      </button>
                    </div>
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

              {/* Skeleton Loader / Notes Grid */}
              {loading ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {[1, 2, 3, 4].map((skeleton) => (
                    <div
                      key={skeleton}
                      className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="mb-3 h-4 w-2/3 rounded bg-slate-200 dark:bg-slate-800" />
                      <div className="mb-2 h-3 w-full rounded bg-slate-200 dark:bg-slate-800" />
                      <div className="h-3 w-4/5 rounded bg-slate-200 dark:bg-slate-800" />
                    </div>
                  ))}
                </div>
              ) : paginatedNotes.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                  No matching notes found. Create a note on the left or clear your search filter.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {paginatedNotes.map((note) => {
                    const isChecked = selectedIds.includes(note.id);
                    return (
                      <article
                        key={note.id}
                        className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
                      >
                        <div>
                          <div className="mb-1.5 flex items-start justify-between gap-2">
                            <label className="flex items-start gap-2">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleSelectNote(note.id)}
                                aria-label={`Select ${note.title}`}
                                className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600"
                              />
                              <h3 className="text-base font-semibold leading-snug">
                                {note.title}
                              </h3>
                            </label>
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
                    );
                  })}
                </div>
              )}

              {/* Pagination Controls */}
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
        )}
      </div>
    </div>
  );
}