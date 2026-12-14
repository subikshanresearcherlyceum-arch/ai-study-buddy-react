import { useState, useEffect, useRef, useCallback } from "react";
import { Link } from "react-router-dom";
import { useNotes } from "../hooks/useNotes";
import { useDebounce } from "../hooks/useDebounce";
import { usePreferences } from "../context/PreferencesContext";
import { useChat } from "../context/ChatContext";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import NoteForm from "../components/NoteForm";
import NoteCard from "../components/NoteCard";
import QuizModal from "../components/QuizModal";
import FlashcardsModal from "../components/FlashcardsModal";
import DeleteConfirmModal from "../components/DeleteConfirmModal";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const STATUS_FILTERS = [
  { key: "active", label: "Active" },
  { key: "due", label: "Due for Review" },
  { key: "pinned", label: "Pinned" },
  { key: "fromChat", label: "From Chat" },
  { key: "archived", label: "Archived" },
  { key: "all", label: "All" },
];

export default function NotesPage() {
  const { preferences } = usePreferences();
  const { userMessageCount } = useChat();
  const { token } = useAuth();
  const { showToast } = useToast();

  const {
    notes,
    dueNotes,
    filteredNotes,
    categories,
    stats,
    isLoadingNotes,
    apiOnline,
    selectedIds,
    searchQuery,
    setSearchQuery,
    selectedCategory,
    setSelectedCategory,
    statusFilter,
    setStatusFilter,
    sortBy,
    setSortBy,
    currentPage,
    setCurrentPage,
    pageSize,
    addNote,
    updateNote,
    scheduleNoteReview,
    restoreNoteVersion,
    deleteNote,
    deleteManyNotes,
    duplicateNote,
    toggleArchive,
    togglePin,
    toggleImportant,
    toggleRevised,
    toggleSelectNote,
    clearSelection,
    exportNotesAsJson,
    refreshNotes,
  } = useNotes();

  const debouncedSearch = useDebounce(searchQuery, 200);
  const [showTrash, setShowTrash] = useState(false);
  const [trashedNotes, setTrashedNotes] = useState([]);
  const [editingNote, setEditingNote] = useState(null);
  const [draftFromUpload, setDraftFromUpload] = useState(null);
  const [noteToDelete, setNoteToDelete] = useState(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [aiBusyLabel, setAiBusyLabel] = useState("");
  const [quizState, setQuizState] = useState({ open: false, title: "", questions: [] });
  const [flashcardsState, setFlashcardsState] = useState({ open: false, title: "", cards: [] });
  const [categorySummary, setCategorySummary] = useState({ category: "", text: "" });
  const [eli5Modal, setEli5Modal] = useState({ title: "", text: "" });
  const [compareIds, setCompareIds] = useState({ a: "", b: "" });
  const [compareResult, setCompareResult] = useState("");
  const [studySessionResult, setStudySessionResult] = useState(null);
  const formTopRef = useRef(null);

  const fetchTrashNotes = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/notes?trash=true`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setTrashedNotes(Array.isArray(data?.notes) ? data.notes : []);
      }
    } catch {
      // Ignore error
    }
  }, [token]);

  useEffect(() => {
    fetchTrashNotes();
  }, [fetchTrashNotes, notes]);

  const handleEditClick = (note) => {
    setDraftFromUpload(null);
    setEditingNote(note);
    formTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadError("");
    const lower = file.name.toLowerCase();
    if (!lower.endsWith(".txt") && !lower.endsWith(".pdf")) {
      setUploadError("Unsupported file type. Please choose a .txt or .pdf file.");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError("File exceeds the 5 MB size limit.");
      return;
    }

    setIsUploading(true);
    setUploadProgress(25);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE_URL}/api/notes/upload`);
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        const pct = Math.min(85, Math.max(25, Math.round((event.loaded / event.total) * 85)));
        setUploadProgress(pct);
      }
    };

    xhr.onload = () => {
      setIsUploading(false);
      setUploadProgress(100);
      try {
        const data = JSON.parse(xhr.responseText || "{}");
        if (xhr.status < 200 || xhr.status >= 300) {
          setUploadError(data?.error || "Could not extract text from file.");
          setUploadProgress(0);
          return;
        }
        setEditingNote(null);
        setDraftFromUpload({
          title: data.title || "Uploaded Note",
          category: preferences.preferredSubject || "General",
          content: data.content || "",
        });
        showToast("Extracted text from file. Review title & category, then save.");
        formTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      } catch {
        setUploadError("Failed to parse upload response.");
        setUploadProgress(0);
      }
    };

    xhr.onerror = () => {
      setIsUploading(false);
      setUploadProgress(0);
      setUploadError("Network error while uploading file.");
    };

    const formData = new FormData();
    formData.append("file", file);
    xhr.send(formData);
  };

  const handleAddNote = async (data) => {
    const ok = await addNote(data);
    if (ok) {
      setDraftFromUpload(null);
      setUploadProgress(0);
      showToast("Note created successfully.");
    } else {
      showToast("Failed to save note.", "error");
    }
    return ok;
  };

  const handleUpdateNote = async (data) => {
    if (!editingNote) return false;
    const ok = await updateNote(editingNote.id, data);
    if (ok) {
      setEditingNote(null);
      showToast("Note updated successfully.");
    } else {
      showToast("Failed to update note.", "error");
    }
    return ok;
  };

  const handleApplyImprovedContent = async (noteId, improvedContent) => {
    const target = notes.find((n) => n.id === noteId);
    if (!target) return;
    const ok = await updateNote(noteId, { ...target, content: improvedContent });
    if (ok) showToast("Applied AI-improved note content.");
  };

  const handleShareNote = async (note) => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/notes/${note.id}/share`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data?.shareUrl) {
        try {
          await navigator.clipboard.writeText(data.shareUrl);
          showToast(`Copied read-only share link: ${data.shareUrl}`);
        } catch {
          showToast(`Share link: ${data.shareUrl}`);
        }
      }
    } catch {
      showToast("Could not generate share link.", "error");
    }
  };

  const handleMoveToTrash = async (note) => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/notes/${note.id}/trash`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        if (editingNote?.id === note.id) setEditingNote(null);
        await refreshNotes();
        await fetchTrashNotes();
        showToast(`Moved "${note.title}" to Trash.`);
      }
    } catch {
      showToast("Could not move note to trash.", "error");
    }
  };

  const handleRestoreNote = async (noteId) => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/notes/${noteId}/restore`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        await refreshNotes();
        await fetchTrashNotes();
        showToast("Note restored from Trash.");
      }
    } catch {
      showToast("Could not restore note.", "error");
    }
  };

  const handleGenerateQuiz = async (note) => {
    setAiBusyLabel("Generating quiz with AI...");
    try {
      const res = await fetch(`${API_BASE_URL}/api/ai/quiz`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          title: note.title,
          content: note.content,
          category: note.category,
        }),
      });
      if (!res.ok) throw new Error("Quiz failed");
      const data = await res.json();
      setQuizState({
        open: true,
        title: note.title,
        questions: data.questions || [],
      });
    } catch {
      showToast("Could not generate quiz right now.", "error");
    } finally {
      setAiBusyLabel("");
    }
  };

  const handleGenerateFlashcards = async (note) => {
    setAiBusyLabel("Generating study flashcards...");
    try {
      const res = await fetch(`${API_BASE_URL}/api/ai/flashcards`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          title: note.title,
          content: note.content,
          category: note.category,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Flashcards failed");
      setFlashcardsState({
        open: true,
        title: note.title,
        cards: data.flashcards || [],
      });
    } catch (err) {
      showToast(err?.message || "Could not generate flashcards.", "error");
    } finally {
      setAiBusyLabel("");
    }
  };

  const handleSummarizeCategory = async () => {
    if (selectedCategory === "All") {
      showToast("Select a specific category in the dropdown first.", "info");
      return;
    }
    setAiBusyLabel(`Summarizing all notes in "${selectedCategory}"...`);
    try {
      const res = await fetch(`${API_BASE_URL}/api/ai/summarize-category`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ category: selectedCategory }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Summary failed");
      setCategorySummary({ category: selectedCategory, text: data.summary || "" });
    } catch (err) {
      showToast(err?.message || "Could not summarize category.", "error");
    } finally {
      setAiBusyLabel("");
    }
  };

  const handleExplainLike15 = async (note) => {
    setAiBusyLabel("Creating simple ELI5 explanation...");
    try {
      const res = await fetch(`${API_BASE_URL}/api/ai/eli5`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          title: note.title,
          content: note.content,
          category: note.category,
        }),
      });
      if (!res.ok) throw new Error("ELI5 failed");
      const data = await res.json();
      setEli5Modal({ title: note.title, text: data.explanation || "" });
    } catch {
      showToast("Could not create simple explanation right now.", "error");
    } finally {
      setAiBusyLabel("");
    }
  };

  const handleCompareNotes = async (e) => {
    e.preventDefault();
    if (!compareIds.a || !compareIds.b || compareIds.a === compareIds.b) {
      showToast("Select two distinct notes to compare.", "info");
      return;
    }
    setAiBusyLabel("Comparing two notes with AI...");
    try {
      const res = await fetch(`${API_BASE_URL}/api/ai/compare-notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ noteIdA: compareIds.a, noteIdB: compareIds.b }),
      });
      if (!res.ok) throw new Error("Compare failed");
      const data = await res.json();
      setCompareResult(data.comparison || "");
    } catch {
      showToast("Could not compare notes right now.", "error");
    } finally {
      setAiBusyLabel("");
    }
  };

  const handleRunStudySession = async () => {
    if (selectedIds.length < 2 || selectedIds.length > 3) {
      showToast("Select 2 to 3 notes using their checkboxes to start a Study Session.", "info");
      return;
    }
    setAiBusyLabel("Preparing Study Session summary & 5 quiz questions...");
    try {
      const res = await fetch(`${API_BASE_URL}/api/ai/study-session`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ noteIds: selectedIds }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Study session failed");
      setStudySessionResult(data);
    } catch (err) {
      showToast(err?.message || "Could not run Study Session.", "error");
    } finally {
      setAiBusyLabel("");
    }
  };

  const handleConfirmDelete = async (id) => {
    await deleteNote(id);
    if (editingNote?.id === id) setEditingNote(null);
    setNoteToDelete(null);
    await fetchTrashNotes();
    showToast("Note permanently deleted.");
  };

  const handleBulkDelete = async () => {
    const count = selectedIds.length;
    await deleteManyNotes(selectedIds);
    setConfirmBulkDelete(false);
    showToast(`Deleted ${count} selected note${count === 1 ? "" : "s"}.`);
  };

  const searchedNotes = filteredNotes.filter((note) => {
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (note.title || "").toLowerCase().includes(q) ||
      (note.category || "").toLowerCase().includes(q) ||
      (note.content || "").toLowerCase().includes(q)
    );
  });

  const totalPages = Math.max(1, Math.ceil(searchedNotes.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedNotes = searchedNotes.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="inline-block bg-teal-100 dark:bg-teal-900/50 text-teal-700 dark:text-teal-300 text-xs font-semibold px-3.5 py-1 rounded-full">
              Notes Workspace · {preferences.preferredSubject}
            </span>
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                apiOnline
                  ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                  : "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300"
              }`}
            >
              {apiOnline ? "Synced with MongoDB" : "Backend Disconnected"}
            </span>
            {dueNotes.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setShowTrash(false);
                  setStatusFilter("due");
                }}
                className="text-xs font-semibold px-2.5 py-1 rounded-full bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300"
              >
                {dueNotes.length} Due for Review
              </button>
            )}
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white">
            Your Study Notes
          </h1>
          <p className="text-gray-600 dark:text-gray-300 text-sm sm:text-base mt-1">
            Upload .txt/.pdf files, generate flashcards &amp; quizzes, review due notes, or summarize a category.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer transition">
            <span>{isUploading ? "Uploading..." : "Upload .TXT / .PDF"}</span>
            <input
              type="file"
              accept=".txt,.pdf,text/plain,application/pdf"
              onChange={handleFileUpload}
              disabled={isUploading}
              className="hidden"
            />
          </label>
          <button
            type="button"
            onClick={handleSummarizeCategory}
            className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-purple-600 hover:bg-purple-700 text-white transition"
          >
            Summarize Category
          </button>
          <button
            type="button"
            onClick={() => setShowTrash((v) => !v)}
            className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-200 transition"
          >
            {showTrash ? "Active Notes" : `Trash (${trashedNotes.length})`}
          </button>
          <button
            type="button"
            onClick={exportNotesAsJson}
            disabled={notes.length === 0}
            className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border border-teal-600 text-teal-700 dark:text-teal-300 disabled:opacity-40 transition"
          >
            Export JSON
          </button>
          <Link
            to="/chat"
            className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-teal-600 hover:bg-teal-700 text-white transition"
          >
            Ask AI
          </Link>
        </div>
      </div>

      {isUploading && (
        <div className="bg-white dark:bg-gray-900 rounded-xl p-4 border border-gray-200 dark:border-gray-800 space-y-2">
          <div className="flex justify-between text-xs font-medium text-gray-600 dark:text-gray-300">
            <span>Extracting text from file...</span>
            <span>{uploadProgress}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
            <div
              className="h-full bg-indigo-600 transition-all duration-200"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        </div>
      )}

      {uploadError && (
        <div
          role="alert"
          className="bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 px-4 py-3 rounded-xl text-sm font-medium"
        >
          {uploadError}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-3">
          <p className="text-lg font-bold text-gray-900 dark:text-white">{stats.total}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">Total Notes</p>
        </div>
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-3">
          <p className="text-lg font-bold text-teal-600 dark:text-teal-400">{userMessageCount}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">Total Chats</p>
        </div>
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-3">
          <p className="text-lg font-bold text-purple-600 dark:text-purple-400">{stats.dueCount}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">Due for Review</p>
        </div>
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-3">
          <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">{stats.createdThisWeek}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">This Week</p>
        </div>
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-3">
          <p className="text-sm font-bold text-amber-600 dark:text-amber-400 truncate">
            {stats.mostUsedCategory}
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400">Top Category</p>
        </div>
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-3">
          <p className="text-lg font-bold text-gray-900 dark:text-white">{stats.avgLength}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">Avg Note Length</p>
        </div>
      </div>

      {aiBusyLabel && (
        <div
          role="status"
          className="bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-indigo-800 dark:text-indigo-200 px-4 py-3 rounded-xl text-sm font-medium flex items-center gap-2.5"
        >
          <span className="w-4 h-4 border-2 border-indigo-600/30 border-t-indigo-600 rounded-full animate-spin" />
          <span>{aiBusyLabel}</span>
        </div>
      )}

      {categorySummary.text && (
        <div className="bg-purple-50/90 dark:bg-purple-950/40 border border-purple-300 dark:border-purple-700 rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-purple-950 dark:text-purple-200">
              Category Summary — {categorySummary.category}
            </h2>
            <button
              type="button"
              onClick={() => setCategorySummary({ category: "", text: "" })}
              className="text-xs font-semibold px-2.5 py-1 rounded-lg border border-purple-400 dark:border-purple-700"
            >
              Close
            </button>
          </div>
          <p className="text-sm text-gray-800 dark:text-gray-200 whitespace-pre-line leading-relaxed">
            {categorySummary.text}
          </p>
        </div>
      )}

      {eli5Modal.text && (
        <div className="bg-amber-50/90 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-amber-950 dark:text-amber-200">
              Explain Like I&apos;m 15 — {eli5Modal.title}
            </h2>
            <button
              type="button"
              onClick={() => setEli5Modal({ title: "", text: "" })}
              className="text-xs font-semibold px-2.5 py-1 rounded-lg border border-amber-400 dark:border-amber-700"
            >
              Close
            </button>
          </div>
          <p className="text-sm text-gray-800 dark:text-gray-200 whitespace-pre-line leading-relaxed">
            {eli5Modal.text}
          </p>
        </div>
      )}

      {studySessionResult && (
        <div className="bg-white dark:bg-gray-900 rounded-2xl p-6 border border-indigo-300 dark:border-indigo-700 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">
              Study Session Summary &amp; Quiz
            </h2>
            <button
              type="button"
              onClick={() => setStudySessionResult(null)}
              className="text-xs font-semibold px-3 py-1 rounded-lg border border-gray-300 dark:border-gray-700"
            >
              Close
            </button>
          </div>
          <p className="text-sm text-gray-700 dark:text-gray-200 whitespace-pre-line">
            {studySessionResult.summary}
          </p>
          <button
            type="button"
            onClick={() =>
              setQuizState({
                open: true,
                title: "Study Session Quiz (5 Questions)",
                questions: studySessionResult.questions || [],
              })
            }
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold"
          >
            Open Interactive 5-Question Quiz Modal
          </button>
        </div>
      )}

      {selectedIds.length > 0 && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
            {selectedIds.length} note{selectedIds.length === 1 ? "" : "s"} selected
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {selectedIds.length >= 2 && selectedIds.length <= 3 && (
              <button
                type="button"
                onClick={handleRunStudySession}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                Start Study Session ({selectedIds.length})
              </button>
            )}
            {confirmBulkDelete ? (
              <>
                <button
                  type="button"
                  onClick={handleBulkDelete}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-red-600 hover:bg-red-700 text-white"
                >
                  Confirm Delete ({selectedIds.length})
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmBulkDelete(false)}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-medium border border-gray-300 dark:border-gray-700"
                >
                  Cancel
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setConfirmBulkDelete(true)}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-red-600 hover:bg-red-700 text-white"
                >
                  Delete Selected
                </button>
                <button
                  type="button"
                  onClick={clearSelection}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-medium border border-gray-300 dark:border-gray-700"
                >
                  Clear Selection
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {!showTrash && (
        <div ref={formTopRef}>
          <NoteForm
            onSubmit={editingNote ? handleUpdateNote : handleAddNote}
            editingNote={editingNote || draftFromUpload}
            onCancelEdit={() => {
              setEditingNote(null);
              setDraftFromUpload(null);
            }}
            existingCategories={categories}
            defaultCategory={preferences.preferredSubject}
          />
        </div>
      )}

      {!showTrash && notes.length >= 2 && (
        <form
          onSubmit={handleCompareNotes}
          className="bg-white dark:bg-gray-900 rounded-2xl p-5 border border-gray-200/80 dark:border-gray-800 space-y-4"
        >
          <h2 className="text-lg font-bold text-gray-900 dark:text-white">
            Compare Two Notes with AI
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              aria-label="Select first note"
              value={compareIds.a}
              onChange={(e) => setCompareIds((p) => ({ ...p, a: e.target.value }))}
              className="px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm"
            >
              <option value="">Choose Note 1...</option>
              {notes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title}
                </option>
              ))}
            </select>

            <select
              aria-label="Select second note"
              value={compareIds.b}
              onChange={(e) => setCompareIds((p) => ({ ...p, b: e.target.value }))}
              className="px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm"
            >
              <option value="">Choose Note 2...</option>
              {notes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-semibold"
          >
            Compare Notes
          </button>

          {compareResult && (
            <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-800/70 border border-gray-200 dark:border-gray-700 text-sm text-gray-800 dark:text-gray-200 whitespace-pre-line">
              {compareResult}
            </div>
          )}
        </form>
      )}

      {showTrash ? (
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">Trash</h2>
          {trashedNotes.length === 0 ? (
            <div className="bg-white dark:bg-gray-900 rounded-2xl p-8 text-center border border-gray-200 dark:border-gray-800 text-sm text-gray-500 dark:text-gray-400">
              Trash is empty.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {trashedNotes.map((note) => (
                <div
                  key={note.id}
                  className="bg-white dark:bg-gray-900 rounded-2xl p-5 border border-gray-200 dark:border-gray-800 space-y-3"
                >
                  <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300">
                    {note.category || "General"}
                  </span>
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white">{note.title}</h3>
                  <p className="text-xs text-gray-600 dark:text-gray-300 line-clamp-3">
                    {note.content}
                  </p>
                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => handleRestoreNote(note.id)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-teal-600 text-white"
                    >
                      Restore
                    </button>
                    <button
                      type="button"
                      onClick={() => setNoteToDelete(note)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-600 text-white"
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
        <>
          <div className="bg-white dark:bg-gray-900 rounded-2xl p-4 sm:p-5 border border-gray-200/80 dark:border-gray-800 space-y-4">
            <div className="flex flex-wrap gap-2">
              {STATUS_FILTERS.map((item) => {
                const active = statusFilter === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setStatusFilter(item.key)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                      active
                        ? "bg-teal-600 text-white"
                        : "bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-teal-50 dark:hover:bg-gray-700"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col md:flex-row gap-3 sm:gap-4 justify-between">
              <div className="flex-1">
                <label htmlFor="notes-search" className="sr-only">
                  Search notes by title or subject
                </label>
                <input
                  id="notes-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search notes by title, subject, or content..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <select
                  aria-label="Filter by category"
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white text-sm"
                >
                  <option value="All">All Categories</option>
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Sort notes"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white text-sm"
                >
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                  <option value="title">Title (A–Z)</option>
                </select>
              </div>
            </div>
          </div>

          {isLoadingNotes ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[0, 1, 2].map((skeleton) => (
                <div
                  key={skeleton}
                  className="h-56 rounded-2xl bg-gray-100 dark:bg-gray-800/70 animate-pulse border border-gray-200 dark:border-gray-800"
                />
              ))}
            </div>
          ) : paginatedNotes.length === 0 ? (
            <div className="bg-white dark:bg-gray-900 rounded-2xl p-10 text-center border border-dashed border-gray-300 dark:border-gray-700 space-y-3">
              <p className="text-lg font-semibold text-gray-900 dark:text-white">
                {notes.length === 0 ? "No study notes yet" : "No matching notes found"}
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400 max-w-md mx-auto">
                {notes.length === 0
                  ? "Create a note above, upload a .txt or .pdf file, or save a response from AI Study Chat."
                  : "Try switching status filters, clearing search text, or selecting All Categories."}
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
                {paginatedNotes.map((note) => (
                  <div key={note.id} className="space-y-1.5">
                    <NoteCard
                      note={note}
                      isSelected={selectedIds.includes(note.id)}
                      onToggleSelect={toggleSelectNote}
                      onEdit={handleEditClick}
                      onApplyImprovedContent={handleApplyImprovedContent}
                      onGenerateQuiz={handleGenerateQuiz}
                      onGenerateFlashcards={handleGenerateFlashcards}
                      onExplainLike15={handleExplainLike15}
                      onScheduleReview={async (id, rating) => {
                        const ok = await scheduleNoteReview(id, rating);
                        if (ok) showToast("Scheduled next spaced-repetition review.");
                      }}
                      onRestoreVersion={async (id, idx) => {
                        const ok = await restoreNoteVersion(id, idx);
                        if (ok) showToast("Restored earlier note version.");
                      }}
                      onRequestDelete={() => handleMoveToTrash(note)}
                      onDuplicate={duplicateNote}
                      onToggleArchive={toggleArchive}
                      onTogglePin={togglePin}
                      onToggleImportant={toggleImportant}
                      onToggleRevised={toggleRevised}
                    />
                    <div className="flex justify-end px-1">
                      <button
                        type="button"
                        onClick={() => handleShareNote(note)}
                        className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline"
                      >
                        Share Link
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs text-gray-500 dark:text-gray-400">
                    Page {safePage} of {totalPages} ({searchedNotes.length} notes)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-semibold border border-gray-300 dark:border-gray-700 disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-semibold border border-gray-300 dark:border-gray-700 disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}

      <QuizModal
        isOpen={quizState.open}
        noteTitle={quizState.title}
        questions={quizState.questions}
        onClose={() => setQuizState((prev) => ({ ...prev, open: false }))}
      />

      <FlashcardsModal
        isOpen={flashcardsState.open}
        noteTitle={flashcardsState.title}
        cards={flashcardsState.cards}
        onClose={() => setFlashcardsState((prev) => ({ ...prev, open: false }))}
        onCompleteDeck={({ known, total }) =>
          showToast(`Completed flashcard deck: ${known}/${total} marked as known!`)
        }
      />

      <DeleteConfirmModal
        note={noteToDelete}
        onCancel={() => setNoteToDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}