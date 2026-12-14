import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function SharedNotePage() {
  const { shareId } = useParams();
  const [note, setNote] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError("");
      try {
        const res = await fetch(`${API_BASE_URL}/api/notes/shared/${shareId}`);
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || "Shared note not found.");
        }
        if (active) setNote(data.note);
      } catch (err) {
        if (active) setError(err?.message || "Could not load shared note.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [shareId]);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <div className="flex items-center justify-between">
        <span className="inline-block bg-teal-100 dark:bg-teal-900/50 text-teal-700 dark:text-teal-300 text-xs font-semibold px-3 py-1 rounded-full">
          Read-Only Shared Note
        </span>
        <Link to="/notes" className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline">
          Open My Notes →
        </Link>
      </div>

      {loading ? (
        <div className="bg-white dark:bg-gray-900 rounded-2xl p-8 border border-gray-200 dark:border-gray-800 text-sm text-gray-500 dark:text-gray-400">
          Loading shared note...
        </div>
      ) : error ? (
        <div className="bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 rounded-2xl p-6 text-sm">
          {error}
        </div>
      ) : (
        <article className="bg-white dark:bg-gray-900 rounded-2xl p-6 sm:p-8 border border-gray-200/80 dark:border-gray-800 shadow-sm space-y-4">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300">
            {note.category || "General"}
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">
            {note.title}
          </h1>
          <p className="text-sm sm:text-base text-gray-700 dark:text-gray-200 whitespace-pre-line leading-relaxed">
            {note.content}
          </p>
        </article>
      )}
    </div>
  );
}