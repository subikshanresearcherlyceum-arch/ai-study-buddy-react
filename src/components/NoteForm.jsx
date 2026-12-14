import { useState, useEffect } from "react";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const PRESET_CATEGORIES = [
  "General",
  "AI & Data Science",
  "Algorithms",
  "DBMS",
  "Web Dev",
  "Exam Prep",
];

export default function NoteForm({
  onSubmit,
  editingNote = null,
  onCancelEdit,
  existingCategories = [],
  defaultCategory = "AI & Data Science",
}) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState(defaultCategory || "AI & Data Science");
  const [content, setContent] = useState("");
  const [suggestedCategories, setSuggestedCategories] = useState([]);
  const [error, setError] = useState("");
  const [aiStatus, setAiStatus] = useState("");
  const [isGeneratingTitle, setIsGeneratingTitle] = useState(false);
  const [isSuggestingCat, setIsSuggestingCat] = useState(false);

  const allCategories = Array.from(
    new Set([...PRESET_CATEGORIES, ...existingCategories].filter(Boolean))
  );

  useEffect(() => {
    if (editingNote) {
      setTitle(editingNote.title || "");
      setCategory(editingNote.category || defaultCategory || "General");
      setContent(editingNote.content || "");
      setSuggestedCategories([]);
      setError("");
      setAiStatus("");
    } else {
      setTitle("");
      setCategory(defaultCategory || "AI & Data Science");
      setContent("");
      setSuggestedCategories([]);
      setError("");
      setAiStatus("");
    }
  }, [editingNote, defaultCategory]);

  const handleGenerateTitle = async () => {
    if (!content.trim()) {
      setError("Write some note content first so AI can generate a title.");
      return;
    }
    setError("");
    setAiStatus("");
    setIsGeneratingTitle(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/ai/generate-title`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: content.trim(), category }),
      });
      if (!res.ok) throw new Error("Title generation failed");
      const data = await res.json();
      if (data?.title) {
        setTitle(data.title);
        setAiStatus(`Title generated (${data.source || "AI"}).`);
      }
    } catch {
      setError("Could not generate title right now. Check the backend server.");
    } finally {
      setIsGeneratingTitle(false);
    }
  };

  const handleSuggestCategories = async () => {
    if (!content.trim()) {
      setError("Write some note content first so AI can suggest categories.");
      return;
    }
    setError("");
    setAiStatus("");
    setIsSuggestingCat(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/ai/suggest-categories`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: content.trim(),
          defaultCategory: category,
        }),
      });
      if (!res.ok) throw new Error("Category suggestion failed");
      const data = await res.json();
      const list = Array.isArray(data?.categories) ? data.categories : [];
      setSuggestedCategories(list);
      if (list.length > 0) {
        setCategory(list[0]);
        setAiStatus(`Suggested: ${list.join(", ")}`);
      }
    } catch {
      setError("Could not suggest categories right now. Check the backend server.");
    } finally {
      setIsSuggestingCat(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedContent = content.trim();
    const trimmedCategory = category.trim() || "General";

    if (!trimmedTitle || !trimmedContent) {
      setError("Please enter both a title and study note content.");
      return;
    }

    setError("");
    const ok = await onSubmit({
      title: trimmedTitle,
      category: trimmedCategory,
      content: trimmedContent,
    });

    if (ok && !editingNote) {
      setTitle("");
      setContent("");
      setSuggestedCategories([]);
      setAiStatus("");
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white dark:bg-gray-900 rounded-2xl p-6 sm:p-7 shadow-sm border border-gray-200/80 dark:border-gray-800 space-y-5"
    >
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">
          {editingNote ? "Edit Study Note" : "Create a New Note"}
        </h2>
        {editingNote && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="text-sm font-medium text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200"
          >
            Cancel Edit
          </button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm px-4 py-3 rounded-xl"
        >
          {error}
        </div>
      )}

      {aiStatus && (
        <div
          role="status"
          className="bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-200 text-xs sm:text-sm px-4 py-2.5 rounded-xl font-medium"
        >
          {aiStatus}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor="note-title"
              className="block text-sm font-medium text-gray-700 dark:text-gray-200"
            >
              Title *
            </label>
            <button
              type="button"
              onClick={handleGenerateTitle}
              disabled={isGeneratingTitle}
              className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline disabled:opacity-50"
            >
              {isGeneratingTitle ? "Generating..." : "AI Generate Title"}
            </button>
          </div>
          <input
            id="note-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Normalization 1NF, 2NF, 3NF"
            className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 transition"
          />
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor="note-category"
              className="block text-sm font-medium text-gray-700 dark:text-gray-200"
            >
              Subject / Category
            </label>
            <button
              type="button"
              onClick={handleSuggestCategories}
              disabled={isSuggestingCat}
              className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline disabled:opacity-50"
            >
              {isSuggestingCat ? "Suggesting..." : "AI Suggest Tags/Category"}
            </button>
          </div>
          <input
            id="note-category"
            type="text"
            list="note-category-options"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="e.g., AI & Data Science, DBMS, Web Dev"
            className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 transition"
          />
          <datalist id="note-category-options">
            {allCategories.map((cat) => (
              <option key={cat} value={cat} />
            ))}
          </datalist>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {allCategories.map((cat) => {
          const active = category.toLowerCase() === cat.toLowerCase();
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                active
                  ? "bg-teal-600 text-white"
                  : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-teal-50 dark:hover:bg-gray-700"
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {suggestedCategories.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
            AI Suggestions:
          </span>
          {suggestedCategories.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setCategory(tag)}
              className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/70 transition"
            >
              {tag}
            </button>
          ))}
        </div>
      )}

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label
            htmlFor="note-content"
            className="block text-sm font-medium text-gray-700 dark:text-gray-200"
          >
            Study Notes / Key Takeaways *
          </label>
          <span className="text-xs text-gray-400 dark:text-gray-500">
            {content.length} chars
          </span>
        </div>
        <textarea
          id="note-content"
          rows={5}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Write summaries, formulas, definitions, or step-by-step explanations..."
          className="w-full px-4 py-3 rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 transition resize-y"
        />
      </div>

      <div className="flex justify-end gap-3">
        <button
          type="submit"
          className="px-6 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold shadow-sm transition cursor-pointer"
        >
          {editingNote ? "Update Note" : "Add Note"}
        </button>
      </div>
    </form>
  );
}