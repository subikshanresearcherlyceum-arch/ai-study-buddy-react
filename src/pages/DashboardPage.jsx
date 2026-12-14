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

function stripToken(raw) {
  if (!raw || typeof raw !== "string") return "";
  let val = raw.trim();
  if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
    val = val.slice(1, -1).trim();
  }
  val = val.replace(/^Bearer\s+/i, "").trim();
  if (!val || ["null", "undefined", "false"].includes(val)) return "";
  return val;
}

function getAuthToken() {
  for (const store of [window.localStorage, window.sessionStorage]) {
    if (!store) continue;
    for (const key of PRIORITY_TOKEN_KEYS) {
      const token = stripToken(store.getItem(key));
      if (token) return token;
    }
  }
  return "";
}

function buildHeaders() {
  const headers = { "Content-Type": "application/json" };
  const token = getAuthToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function toArray(payload, keys = []) {
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === "object") {
    for (const key of keys) {
      if (Array.isArray(payload[key])) return payload[key];
      if (payload.data && Array.isArray(payload.data[key])) return payload.data[key];
    }
    if (Array.isArray(payload.data)) return payload.data;
  }
  return [];
}

export default function DashboardPage() {
  const [notes, setNotes] = useState([]);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    setNotice("");

    try {
      const [notesRes, chatRes] = await Promise.allSettled([
        fetch(`${API_BASE_URL}/api/notes`, {
          method: "GET",
          headers: buildHeaders(),
          credentials: "include"
        }),
        fetch(`${API_BASE_URL}/api/chat`, {
          method: "GET",
          headers: buildHeaders(),
          credentials: "include"
        })
      ]);

      if (notesRes.status === "fulfilled" && notesRes.value.ok) {
        const notesJson = await notesRes.value.json().catch(() => []);
        setNotes(toArray(notesJson, ["notes", "items"]));
      } else {
        setNotes([]);
      }

      if (chatRes.status === "fulfilled" && chatRes.value.ok) {
        const chatJson = await chatRes.value.json().catch(() => []);
        setMessages(toArray(chatJson, ["messages", "history", "chats"]));
      } else {
        setMessages([]);
      }

      const notesNotOk = notesRes.status === "fulfilled" && !notesRes.value.ok;
      const chatNotOk = chatRes.status === "fulfilled" && !chatRes.value.ok;
      if (notesNotOk || chatNotOk) {
        setNotice("Some backend metrics could not be loaded yet; showing available summary.");
      }
    } catch {
      setNotes([]);
      setMessages([]);
      setNotice("Showing default dashboard summary.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const safeNotes = Array.isArray(notes) ? notes : [];
  const safeMessages = Array.isArray(messages) ? messages : [];

  const stats = useMemo(() => {
    const notesCount = safeNotes.length;
    const messagesCount = safeMessages.length;
    const subjects = new Set(
      safeNotes
        .map((n) => (typeof n?.subject === "string" && n.subject.trim() ? n.subject.trim() : "General"))
        .filter(Boolean)
    );
    return {
      notesCount,
      messagesCount,
      subjectsCount: subjects.size
    };
  }, [safeNotes, safeMessages]);

  const recentNotes = useMemo(() => safeNotes.slice(0, 4), [safeNotes]);

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Study Dashboard</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Overview of your AI &amp; Data Science notes, AI chat activity, and quick actions.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="/chat"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Ask AI
            </a>
            <a
              href="/notes"
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              Manage Notes
            </a>
            <button
              type="button"
              onClick={loadDashboardData}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Refresh
            </button>
          </div>
        </div>

        {notice && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
            {notice}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Saved Notes
            </div>
            <div className="mt-2 text-3xl font-extrabold text-indigo-600 dark:text-indigo-400">
              {loading ? "..." : stats.notesCount}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Chat Messages
            </div>
            <div className="mt-2 text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
              {loading ? "..." : stats.messagesCount}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Subjects Covered
            </div>
            <div className="mt-2 text-3xl font-extrabold text-amber-600 dark:text-amber-400">
              {loading ? "..." : stats.subjectsCount}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold">Recent Study Notes</h2>
          {loading ? (
            <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">Loading dashboard...</p>
          ) : recentNotes.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
              No notes available yet. Head over to{" "}
              <a href="/notes" className="font-semibold text-indigo-600 underline dark:text-indigo-400">
                Notes
              </a>{" "}
              to create one.
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
              {recentNotes.map((note, idx) => (
                <div
                  key={note?._id || note?.id || `dash-note-${idx}`}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/60"
                >
                  <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                    {note?.subject || "General"}
                  </div>
                  <div className="mt-1 font-bold">{note?.title || "Untitled Note"}</div>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                    {note?.content || ""}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}