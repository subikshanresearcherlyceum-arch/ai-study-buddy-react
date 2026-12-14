import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { useNotes } from "../hooks/useNotes";
import { useChat } from "../context/ChatContext";
import { useProfile } from "../context/ProfileContext";
import { useAuth } from "../context/AuthContext";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

function formatTime(ts) {
  try {
    return new Date(ts).toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export default function DashboardPage() {
  const { notes, stats } = useNotes();
  const { conversations, userMessageCount, recentQuestions } = useChat();
  const { profile } = useProfile();
  const { token } = useAuth();

  const [dbStatus, setDbStatus] = useState({ connected: false, label: "Checking..." });
  const [aiStats, setAiStats] = useState({
    totalNotes: 0,
    totalConversations: 0,
    questionsAsked: 0,
    quizzesGeneratedCount: 0,
    notesImprovedCount: 0,
    avgResponseTimeMs: null,
    totalTokensUsed: 0,
    last7Days: [],
    mostUsedCategories: [],
    recentInteractions: [],
  });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const healthRes = await fetch(`${API_BASE_URL}/api/health`);
        if (active && healthRes.ok) {
          const h = await healthRes.json();
          setDbStatus({
            connected: Boolean(h?.database?.connected),
            label: h?.database?.connected ? "MongoDB Connected" : "Local JSON Fallback",
          });
        }

        if (token) {
          const statsRes = await fetch(`${API_BASE_URL}/api/ai/stats`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (active && statsRes.ok) {
            const s = await statsRes.json();
            setAiStats((prev) => ({ ...prev, ...s }));
          }
        }
      } catch {
        if (active) {
          setDbStatus({ connected: false, label: "Backend Offline" });
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [notes, conversations, token]);

  const recentNotes = useMemo(
    () => [...notes].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 5),
    [notes]
  );

  const categoryBreakdown = useMemo(() => {
    if (Array.isArray(aiStats.mostUsedCategories) && aiStats.mostUsedCategories.length > 0) {
      return aiStats.mostUsedCategories;
    }
    if (notes.length === 0) return [];
    const counts = {};
    notes.forEach((n) => {
      const cat = (n.category || "General").trim() || "General";
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([category, count]) => ({
        category,
        count,
        percent: Math.round((count / notes.length) * 100),
      }))
      .sort((a, b) => b.count - a.count);
  }, [aiStats.mostUsedCategories, notes]);

  const maxDayTotal = useMemo(() => {
    const list = Array.isArray(aiStats.last7Days) ? aiStats.last7Days : [];
    return Math.max(1, ...list.map((d) => d.total || 0));
  }, [aiStats.last7Days]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="inline-block bg-teal-100 dark:bg-teal-900/50 text-teal-700 dark:text-teal-300 text-xs font-semibold px-3.5 py-1 rounded-full">
              {profile.displayName} · {profile.preferredTone} Tone
            </span>
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                dbStatus.connected
                  ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                  : "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300"
              }`}
            >
              {dbStatus.label}
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white">
            Learning Analytics Dashboard
          </h1>
          <p className="text-gray-600 dark:text-gray-300 text-sm sm:text-base mt-1">
            {aiStats.avgResponseTimeMs != null
              ? `Avg AI speed: ${aiStats.avgResponseTimeMs}ms`
              : "Track your study activity across notes, chats, and quizzes"}
            {aiStats.totalTokensUsed > 0 ? ` · ${aiStats.totalTokensUsed} tokens logged` : ""}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/chat"
            className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-teal-600 hover:bg-teal-700 text-white transition"
          >
            Ask AI
          </Link>
          <Link
            to="/notes"
            className="px-4 py-2.5 rounded-xl text-sm font-semibold border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-200 hover:border-teal-500 transition"
          >
            Manage Notes
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <Link
          to="/notes"
          className="bg-white dark:bg-gray-900 rounded-2xl p-5 border border-gray-200/80 dark:border-gray-800 hover:border-teal-500 shadow-sm transition block"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            Total Notes
          </p>
          <p className="text-3xl font-bold text-gray-900 dark:text-white mt-2">
            {aiStats.totalNotes || stats.total}
          </p>
        </Link>

        <Link
          to="/chat"
          className="bg-white dark:bg-gray-900 rounded-2xl p-5 border border-gray-200/80 dark:border-gray-800 hover:border-teal-500 shadow-sm transition block"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            Conversations
          </p>
          <p className="text-3xl font-bold text-cyan-600 dark:text-cyan-400 mt-2">
            {aiStats.totalConversations || conversations.length}
          </p>
        </Link>

        <Link
          to="/chat"
          className="bg-white dark:bg-gray-900 rounded-2xl p-5 border border-gray-200/80 dark:border-gray-800 hover:border-teal-500 shadow-sm transition block"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            Questions Asked
          </p>
          <p className="text-3xl font-bold text-teal-600 dark:text-teal-400 mt-2">
            {aiStats.questionsAsked || userMessageCount}
          </p>
        </Link>

        <Link
          to="/notes"
          className="bg-white dark:bg-gray-900 rounded-2xl p-5 border border-gray-200/80 dark:border-gray-800 hover:border-teal-500 shadow-sm transition block"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            Quizzes Generated
          </p>
          <p className="text-3xl font-bold text-amber-600 dark:text-amber-400 mt-2">
            {aiStats.quizzesGeneratedCount}
          </p>
        </Link>

        <Link
          to="/notes"
          className="bg-white dark:bg-gray-900 rounded-2xl p-5 border border-gray-200/80 dark:border-gray-800 hover:border-teal-500 shadow-sm transition block"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            Notes Improved
          </p>
          <p className="text-3xl font-bold text-indigo-600 dark:text-indigo-400 mt-2">
            {aiStats.notesImprovedCount}
          </p>
        </Link>
      </div>

      {/* Last 7 Days Activity + Most Used Categories */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-gray-900 rounded-2xl p-6 border border-gray-200/80 dark:border-gray-800 shadow-sm space-y-4">
          <h2 className="text-lg font-bold text-gray-900 dark:text-white">
            Activity Over Last 7 Days
          </h2>
          {!Array.isArray(aiStats.last7Days) || aiStats.last7Days.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Start creating notes or asking AI to build your 7-day study log.
            </p>
          ) : (
            <div className="grid grid-cols-7 gap-2 items-end h-40 pt-4">
              {aiStats.last7Days.map((day) => {
                const heightPct = Math.max(8, Math.round((day.total / maxDayTotal) * 100));
                return (
                  <div key={day.label} className="flex flex-col items-center gap-1.5 h-full justify-end">
                    <span className="text-[11px] font-bold text-gray-700 dark:text-gray-200">
                      {day.total}
                    </span>
                    <div className="w-full max-w-8 bg-gray-100 dark:bg-gray-800 rounded-t-lg h-24 flex items-end overflow-hidden">
                      <div
                        className="w-full bg-teal-600 dark:bg-teal-400 rounded-t-lg transition-all"
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-xs text-gray-500 dark:text-gray-400">{day.label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-gray-900 rounded-2xl p-6 border border-gray-200/80 dark:border-gray-800 shadow-sm space-y-4">
          <h2 className="text-lg font-bold text-gray-900 dark:text-white">
            Most Used Categories
          </h2>
          {categoryBreakdown.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              No notes yet. Create one to see category distribution.
            </p>
          ) : (
            <div className="space-y-3">
              {categoryBreakdown.map((item) => (
                <div key={item.category} className="space-y-1">
                  <div className="flex justify-between text-xs sm:text-sm font-medium text-gray-700 dark:text-gray-200">
                    <span>{item.category}</span>
                    <span>
                      {item.count} ({item.percent}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-teal-600 dark:bg-teal-400 transition-all duration-300"
                      style={{ width: `${item.percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Notes, Recent Questions & Recent AI Interactions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-gray-900 rounded-2xl p-6 border border-gray-200/80 dark:border-gray-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">Recent 5 Notes</h2>
            <Link to="/notes" className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline">
              All Notes →
            </Link>
          </div>
          {recentNotes.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">No study notes yet.</p>
          ) : (
            <ul className="divide-y divide-gray-100 dark:divide-gray-800">
              {recentNotes.map((n) => (
                <li key={n.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                      {n.title}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {n.category || "General"} · {formatTime(n.createdAt)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white dark:bg-gray-900 rounded-2xl p-6 border border-gray-200/80 dark:border-gray-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">
              Recent 5 Chat Questions
            </h2>
            <Link to="/chat" className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline">
              Open Chat →
            </Link>
          </div>
          {recentQuestions.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">No chat questions asked yet.</p>
          ) : (
            <ul className="divide-y divide-gray-100 dark:divide-gray-800">
              {recentQuestions.map((q) => (
                <li key={q.id} className="py-3">
                  <p className="text-sm font-medium text-gray-900 dark:text-white wrap-break-word">
                    {q.text}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    {formatTime(q.timestamp)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-2xl p-6 border border-gray-200/80 dark:border-gray-800 shadow-sm space-y-4">
        <h2 className="text-lg font-bold text-gray-900 dark:text-white">
          Recent AI Interactions
        </h2>
        {!Array.isArray(aiStats.recentInteractions) || aiStats.recentInteractions.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            No AI interactions recorded yet.
          </p>
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {aiStats.recentInteractions.map((item) => (
              <li key={item.id} className="py-3 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-gray-900 dark:text-white">
                    [{item.type}] {item.title}
                  </span>
                  <span className="text-xs text-teal-600 dark:text-teal-400 font-medium">
                    {item.source} · {formatTime(item.createdAt)}
                  </span>
                </div>
                <p className="text-xs text-gray-600 dark:text-gray-300">{item.preview}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}