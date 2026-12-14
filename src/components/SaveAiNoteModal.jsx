import { useState, useEffect } from "react";

export default function SaveAiNoteModal({
  isOpen,
  initialContent = "",
  defaultCategory = "General",
  onClose,
  onSaveNote,
}) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState(defaultCategory);
  const [content, setContent] = useState(initialContent);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isOpen) {
      const firstLine = initialContent.split("\n")[0]?.replace(/^[^a-zA-Z0-9]+/, "") || "";
      setTitle(firstLine.slice(0, 70) || "AI Study Response");
      setCategory(defaultCategory || "General");
      setContent(initialContent);
      setError("");
    }
  }, [isOpen, initialContent, defaultCategory]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Please enter a title for your note.");
      return;
    }
    if (!content.trim()) {
      setError("Note content cannot be empty.");
      return;
    }
    const ok = onSaveNote({
      title: title.trim(),
      category: (category || "General").trim() || "General",
      content: content.trim(),
    });
    if (ok) {
      onClose();
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-gray-950/65 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-ai-note-title"
    >
      <div className="bg-white dark:bg-gray-900 rounded-2xl max-w-lg w-full p-6 border border-gray-200 dark:border-gray-800 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <h3
            id="save-ai-note-title"
            className="text-lg font-bold text-gray-900 dark:text-white"
          >
            Save AI Response as Note
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 text-lg"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="ai-note-title"
              className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1"
            >
              Note Title *
            </label>
            <input
              id="ai-note-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div>
            <label
              htmlFor="ai-note-category"
              className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1"
            >
              Subject / Category
            </label>
            <input
              id="ai-note-category"
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div>
            <label
              htmlFor="ai-note-content"
              className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1"
            >
              Content *
            </label>
            <textarea
              id="ai-note-content"
              rows={5}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-y"
            />
          </div>

          {error && (
            <p className="text-sm text-red-600 dark:text-red-400 font-medium">{error}</p>
          )}

          <div className="flex justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-sm font-semibold bg-teal-600 hover:bg-teal-700 text-white transition"
            >
              Save to Notes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}