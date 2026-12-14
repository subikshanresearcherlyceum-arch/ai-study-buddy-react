import { useState } from "react";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function NoteCard({
  note,
  isSelected = false,
  onToggleSelect,
  onEdit,
  onApplyImprovedContent,
  onGenerateQuiz,
  onGenerateFlashcards,
  onExplainLike15,
  onScheduleReview,
  onRestoreVersion,
  onRequestDelete,
  onDuplicate,
  onToggleArchive,
  onTogglePin,
  onToggleImportant,
  onToggleRevised,
}) {
  const [improvedDraft, setImprovedDraft] = useState("");
  const [isImproving, setIsImproving] = useState(false);
  const [showVersions, setShowVersions] = useState(false);

  const handleImproveNote = async () => {
    setIsImproving(true);
    try {
      const token = window.localStorage.getItem("ai-study-buddy-token-v1") || "";
      const res = await fetch(`${API_BASE_URL}/api/ai/improve-note`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          title: note.title,
          content: note.content,
          category: note.category,
        }),
      });
      if (!res.ok) throw new Error("Improve failed");
      const data = await res.json();
      setImprovedDraft(data.improvedContent || "");
    } catch {
      setImprovedDraft("Could not generate improved note right now.");
    } finally {
      setIsImproving(false);
    }
  };

  const versions = Array.isArray(note.versionHistory) ? note.versionHistory : [];
  const isDue = Boolean(note.nextReviewAt && note.nextReviewAt <= Date.now());

  return (
    <article className="bg-white dark:bg-gray-900 rounded-2xl p-5 sm:p-6 border border-gray-200/80 dark:border-gray-800 shadow-sm flex flex-col justify-between gap-4">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {onToggleSelect && (
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => onToggleSelect(note.id)}
                aria-label={`Select note ${note.title}`}
                className="w-4 h-4 rounded accent-teal-600 cursor-pointer mr-1"
              />
            )}
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-100 dark:bg-teal-900/50 text-teal-700 dark:text-teal-300">
              {note.category || "General"}
            </span>
            {note.pinned && (
              <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                Pinned
              </span>
            )}
            {note.important && (
              <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                Important
              </span>
            )}
            {isDue && (
              <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300">
                Due for Review
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => onTogglePin?.(note.id)}
            aria-label={note.pinned ? "Unpin note" : "Pin note"}
            className="text-xs font-semibold px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            {note.pinned ? "Unpin" : "Pin"}
          </button>
        </div>

        <h3 className="text-lg font-bold text-gray-900 dark:text-white leading-snug">
          {note.title}
        </h3>

        <p className="text-sm text-gray-600 dark:text-gray-300 whitespace-pre-line line-clamp-4">
          {note.content}
        </p>

        {improvedDraft && (
          <div className="p-3.5 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 space-y-2.5">
            <p className="text-xs font-bold text-indigo-800 dark:text-indigo-200">
              AI Improved Draft
            </p>
            <p className="text-xs text-gray-800 dark:text-gray-200 whitespace-pre-line max-h-40 overflow-y-auto">
              {improvedDraft}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onApplyImprovedContent?.(note.id, improvedDraft);
                  setImprovedDraft("");
                }}
                className="px-3 py-1 rounded-lg bg-indigo-600 text-white text-xs font-semibold"
              >
                Apply to Note
              </button>
              <button
                type="button"
                onClick={() => setImprovedDraft("")}
                className="px-3 py-1 rounded-lg border border-gray-300 dark:border-gray-700 text-xs font-medium"
              >
                Discard
              </button>
            </div>
          </div>
        )}

        {showVersions && (
          <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/70 border border-gray-200 dark:border-gray-700 space-y-2">
            <p className="text-xs font-bold text-gray-800 dark:text-gray-200">
              Previous Versions (Last {versions.length})
            </p>
            {versions.length === 0 ? (
              <p className="text-xs text-gray-500">No earlier edits recorded yet.</p>
            ) : (
              versions.map((ver, idx) => (
                <div
                  key={`${ver.savedAt}-${idx}`}
                  className="flex items-center justify-between gap-2 text-xs border-t border-gray-200 dark:border-gray-700 pt-2 first:border-t-0 first:pt-0"
                >
                  <div className="truncate">
                    <span className="font-semibold">{ver.title}</span>{" "}
                    <span className="text-gray-400">
                      ({new Date(ver.savedAt).toLocaleDateString()})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onRestoreVersion?.(note.id, idx);
                      setShowVersions(false);
                    }}
                    className="px-2.5 py-1 rounded bg-teal-600 text-white font-semibold shrink-0"
                  >
                    Restore
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      <div className="space-y-2.5 pt-2 border-t border-gray-100 dark:border-gray-800">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={handleImproveNote}
            disabled={isImproving}
            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100"
          >
            {isImproving ? "Improving..." : "AI Improve"}
          </button>
          <button
            type="button"
            onClick={() => onGenerateQuiz?.(note)}
            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 hover:bg-teal-100"
          >
            Generate Quiz
          </button>
          <button
            type="button"
            onClick={() => onGenerateFlashcards?.(note)}
            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 hover:bg-purple-100"
          >
            Flashcards
          </button>
          <button
            type="button"
            onClick={() => onExplainLike15?.(note)}
            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 hover:bg-amber-100"
          >
            ELI5
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onScheduleReview?.(note.id, "good")}
              className="px-2 py-1 rounded border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
            >
              Schedule Review
            </button>
            {versions.length > 0 && (
              <button
                type="button"
                onClick={() => setShowVersions((v) => !v)}
                className="px-2 py-1 rounded border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
              >
                History ({versions.length})
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onToggleImportant?.(note.id)}
              className="px-2 py-1 rounded text-gray-600 dark:text-gray-300 hover:underline"
            >
              {note.important ? "Unmark Imp" : "Important"}
            </button>
            <button
              type="button"
              onClick={() => onToggleRevised?.(note.id)}
              className="px-2 py-1 rounded text-gray-600 dark:text-gray-300 hover:underline"
            >
              {note.revised ? "Revised ✓" : "Mark Revised"}
            </button>
            <button
              type="button"
              onClick={() => onDuplicate?.(note)}
              className="px-2 py-1 rounded text-gray-600 dark:text-gray-300 hover:underline"
            >
              Copy
            </button>
            <button
              type="button"
              onClick={() => onEdit?.(note)}
              className="px-2 py-1 rounded text-teal-600 dark:text-teal-400 font-semibold hover:underline"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => onToggleArchive?.(note.id)}
              className="px-2 py-1 rounded text-gray-500 hover:underline"
            >
              {note.archived ? "Unarchive" : "Archive"}
            </button>
            <button
              type="button"
              onClick={() => onRequestDelete?.(note)}
              className="px-2 py-1 rounded text-red-600 dark:text-red-400 font-semibold hover:underline"
            >
              Trash
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}