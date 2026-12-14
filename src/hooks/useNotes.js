import { useState, useEffect, useMemo, useCallback } from "react";
import { useAuth } from "../context/AuthContext";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export function useNotes() {
  const { token, isAuthenticated } = useAuth();
  const [notes, setNotes] = useState([]);
  const [isLoadingNotes, setIsLoadingNotes] = useState(false);
  const [apiOnline, setApiOnline] = useState(true);
  const [selectedIds, setSelectedIds] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [statusFilter, setStatusFilter] = useState("active");
  const [sortBy, setSortBy] = useState("newest");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 6;

  const authHeaders = useMemo(
    () => (token ? { Authorization: `Bearer ${token}` } : {}),
    [token]
  );

  const refreshNotes = useCallback(async () => {
    if (!isAuthenticated || !token) {
      setNotes([]);
      return;
    }
    setIsLoadingNotes(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/notes?page=1&limit=100`, {
        headers: authHeaders,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setNotes(Array.isArray(data?.notes) ? data.notes : []);
      setApiOnline(true);
    } catch {
      setApiOnline(false);
    } finally {
      setIsLoadingNotes(false);
    }
  }, [authHeaders, isAuthenticated, token]);

  useEffect(() => {
    refreshNotes();
  }, [refreshNotes]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedCategory, statusFilter, sortBy]);

  const addNote = useCallback(
    async (payload) => {
      if (!token) return false;
      try {
        const res = await fetch(`${API_BASE_URL}/api/notes`, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...authHeaders },
          body: JSON.stringify(payload),
        });
        if (!res.ok) return false;
        const data = await res.json();
        if (Array.isArray(data?.notes)) {
          setNotes(data.notes);
        } else if (data?.note) {
          setNotes((prev) => [data.note, ...prev]);
        }
        return true;
      } catch {
        return false;
      }
    },
    [authHeaders, token]
  );

  const updateNote = useCallback(
    async (id, updates) => {
      if (!token) return false;
      try {
        const res = await fetch(`${API_BASE_URL}/api/notes/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json", ...authHeaders },
          body: JSON.stringify(updates),
        });
        if (!res.ok) return false;
        const data = await res.json();
        if (Array.isArray(data?.notes)) {
          setNotes(data.notes);
        } else if (data?.note) {
          setNotes((prev) => prev.map((n) => (n.id === id ? data.note : n)));
        }
        return true;
      } catch {
        return false;
      }
    },
    [authHeaders, token]
  );

  const scheduleNoteReview = useCallback(
    async (id, rating = "good") => {
      if (!token) return false;
      try {
        const res = await fetch(`${API_BASE_URL}/api/notes/${id}/review`, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...authHeaders },
          body: JSON.stringify({ rating }),
        });
        if (!res.ok) return false;
        const data = await res.json();
        if (data?.note) {
          setNotes((prev) => prev.map((n) => (n.id === id ? data.note : n)));
        }
        return true;
      } catch {
        return false;
      }
    },
    [authHeaders, token]
  );

  const restoreNoteVersion = useCallback(
    async (id, versionIndex) => {
      if (!token) return false;
      try {
        const res = await fetch(
          `${API_BASE_URL}/api/notes/${id}/restore-version/${versionIndex}`,
          {
            method: "POST",
            headers: authHeaders,
          }
        );
        if (!res.ok) return false;
        const data = await res.json();
        if (data?.note) {
          setNotes((prev) => prev.map((n) => (n.id === id ? data.note : n)));
        }
        return true;
      } catch {
        return false;
      }
    },
    [authHeaders, token]
  );

  const deleteNote = useCallback(
    async (id) => {
      if (!token) return;
      try {
        const res = await fetch(`${API_BASE_URL}/api/notes/${id}`, {
          method: "DELETE",
          headers: authHeaders,
        });
        if (res.ok) {
          const data = await res.json();
          setNotes(Array.isArray(data?.notes) ? data.notes : []);
          setSelectedIds((prev) => prev.filter((item) => item !== id));
        }
      } catch {
        // Ignore network error
      }
    },
    [authHeaders, token]
  );

  const deleteManyNotes = useCallback(
    async (ids) => {
      for (const id of ids) {
        await deleteNote(id);
      }
      setSelectedIds([]);
    },
    [deleteNote]
  );

  const duplicateNote = useCallback(
    async (note) => {
      await addNote({
        title: `${note.title} (Copy)`,
        content: note.content,
        category: note.category,
        important: note.important,
      });
    },
    [addNote]
  );

  const toggleFlag = useCallback(
    async (id, key) => {
      const target = notes.find((n) => n.id === id);
      if (!target) return;
      await updateNote(id, { [key]: !target[key] });
    },
    [notes, updateNote]
  );

  const toggleArchive = useCallback((id) => toggleFlag(id, "archived"), [toggleFlag]);
  const togglePin = useCallback((id) => toggleFlag(id, "pinned"), [toggleFlag]);
  const toggleImportant = useCallback((id) => toggleFlag(id, "important"), [toggleFlag]);
  const toggleRevised = useCallback((id) => toggleFlag(id, "revised"), [toggleFlag]);

  const toggleSelectNote = useCallback((id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  const clearSelection = useCallback(() => setSelectedIds([]), []);

  const exportNotesAsJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(notes, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ai-study-buddy-notes.json";
    a.click();
    URL.revokeObjectURL(url);
  }, [notes]);

  const categories = useMemo(() => {
    const set = new Set(["AI & Data Science", "DBMS", "Algorithms", "General"]);
    notes.forEach((n) => {
      if (n.category) set.add(n.category);
    });
    return Array.from(set);
  }, [notes]);

  const dueNotes = useMemo(() => {
    const now = Date.now();
    return notes.filter((n) => !n.archived && n.nextReviewAt && n.nextReviewAt <= now);
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const now = Date.now();
    return notes
      .filter((note) => {
        if (statusFilter === "active" && note.archived) return false;
        if (statusFilter === "archived" && !note.archived) return false;
        if (statusFilter === "pinned" && (!note.pinned || note.archived)) return false;
        if (statusFilter === "fromChat" && !note.linkedChatMessageId) return false;
        if (statusFilter === "due" && (!note.nextReviewAt || note.nextReviewAt > now || note.archived)) {
          return false;
        }
        if (selectedCategory !== "All" && note.category !== selectedCategory) return false;
        return true;
      })
      .sort((a, b) => {
        if (Boolean(b.pinned) !== Boolean(a.pinned)) {
          return Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
        }
        if (sortBy === "oldest") return (a.createdAt || 0) - (b.createdAt || 0);
        if (sortBy === "title") return (a.title || "").localeCompare(b.title || "");
        return (b.createdAt || 0) - (a.createdAt || 0);
      });
  }, [notes, selectedCategory, sortBy, statusFilter]);

  const stats = useMemo(() => {
    const dayMs = 24 * 60 * 60 * 1000;
    const now = Date.now();
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const counts = {};
    let totalLen = 0;
    notes.forEach((n) => {
      const cat = n.category || "General";
      counts[cat] = (counts[cat] || 0) + 1;
      totalLen += (n.content || "").length;
    });

    const topCat =
      Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || "None";

    return {
      total: notes.length,
      dueCount: dueNotes.length,
      createdToday: notes.filter((n) => (n.createdAt || 0) >= todayStart.getTime()).length,
      createdThisWeek: notes.filter((n) => (n.createdAt || 0) >= now - 7 * dayMs).length,
      mostUsedCategory: topCat,
      avgLength: notes.length > 0 ? Math.round(totalLen / notes.length) : 0,
    };
  }, [dueNotes.length, notes]);

  return {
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
  };
}