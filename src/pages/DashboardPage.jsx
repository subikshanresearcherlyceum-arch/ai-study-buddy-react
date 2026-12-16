import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { generateNoteSummary } from "../utils/aiStudyEngine";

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
  if (token) headers.Authorization = `Bearer ${token}`;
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

const DEMO_SAMPLE_NOTES = [
  {
    title: "Database Normalization (1NF to BCNF)",
    subject: "DBMS",
    content:
      "1NF removes repeating groups and ensures atomic column values. 2NF removes partial dependencies on composite primary keys. 3NF removes transitive dependencies between non-key attributes. BCNF requires every determinant to be a candidate key."
  },
  {
    title: "React Hooks & Rendering Lifecycle",
    subject: "Web Development",
    content:
      "useState triggers re-renders when state values change via Object.is comparison. useMemo caches expensive derived calculations across renders, while useCallback preserves function references passed to memoized child components."
  },
  {
    title: "Gradient Descent & Overfitting",
    subject: "AI & Data Science",
    content:
      "Gradient descent iteratively updates model weights in the negative gradient direction scaled by the learning rate. Overfitting occurs when training error is low but validation error rises; regularization, dropout, and early stopping mitigate it."
  }
];

export default function DashboardPage() {
  const [notes, setNotes] = useState([]);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [knowledgeSummary, setKnowledgeSummary] = useState("");
  const [seedingDemo, setSeedingDemo] = useState(false);

  // In-app feedback widget
  const [feedbackType, setFeedbackType] = useState("Suggestion");
  const [feedbackText, setFeedbackText] = useState("");
  const [feedbackSent, setFeedbackSent] = useState("");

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
        fetch(`${API_BASE_URL}/api/notes/conversations`, {
          method: "GET",
          headers: buildHeaders(),
          credentials: "include"
        })
      ]);

      if (notesRes.status === "fulfilled" && notesRes.value.ok) {
        const data = await notesRes.value.json().catch(() => ({}));
        setNotes(toArray(data, ["notes"]));
      }

      if (chatRes.status === "fulfilled" && chatRes.value.ok) {
        const data = await chatRes.value.json().catch(() => ({}));
        setMessages(toArray(data, ["conversations", "messages"]));
      }
    } catch {
      setNotice("Some metrics are running in offline fallback mode.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const subjectsCount = useMemo(() => {
    const set = new Set(notes.map((n) => n.subject || n.category || "General"));
    return set.size;
  }, [notes]);

  const handleBuildKnowledgeSummary = useCallback(() => {
    if (notes.length === 0) {
      setKnowledgeSummary("Add at least one note on the Notes page to generate your Personal Knowledge Summary.");
      return;
    }
    const grouped = {};
    for (const n of notes) {
      const cat = n.subject || n.category || "General";
      if (!grouped[cat]) grouped[cat] = [];
      grouped[cat].push(n);
    }
    const sections = Object.entries(grouped).map(([cat, list]) => {
      const bullets = list.slice(0, 4).map((item) => generateNoteSummary(item)).join("\n");
      return `=== ${cat} (${list.length} note${list.length > 1 ? "s" : ""}) ===\n${bullets}`;
    });
    setKnowledgeSummary(sections.join("\n\n"));
  }, [notes]);

  const handleSeedDemoNotes = useCallback(async () => {
    setSeedingDemo(true);
    setNotice("");
    try {
      for (const sample of DEMO_SAMPLE_NOTES) {
        await fetch(`${API_BASE_URL}/api/notes`, {
          method: "POST",
          headers: buildHeaders(),
          credentials: "include",
          body: JSON.stringify({ ...sample, category: sample.subject })
        }).catch(() => {});
      }
      await loadDashboardData();
      setNotice("Sample study notes added for demo presentation!");
    } finally {
      setSeedingDemo(false);
    }
  }, [loadDashboardData]);

  const handleSendAppFeedback = useCallback(
    async (e) => {
      e.preventDefault();
      const text = feedbackText.trim();
      if (!text) return;

      await fetch(`${API_BASE_URL}/api/ai/feedback`, {
        method: "POST",
        headers: buildHeaders(),
        credentials: "include",
        body: JSON.stringify({ category: feedbackType, message: text })
      }).catch(() => {});

      const existing = JSON.parse(
        window.localStorage.getItem("ai-study-buddy-app-feedback") || "[]"
      );
      existing.unshift({
        type: feedbackType,
        message: text,
        at: new Date().toISOString()
      });
      window.localStorage.setItem(
        "ai-study-buddy-app-feedback",
        JSON.stringify(existing.slice(0, 20))
      );

      setFeedbackText("");
      setFeedbackSent("Feedback submitted! Thank you for helping improve AI Study Buddy.");
    },
    [feedbackText, feedbackType]
  );

  const onboardingSteps = [
    {
      label: "Create your first study note",
      done: notes.length > 0,
      to: "/notes"
    },
    {
      label: "Ask AI using pinned notes in Study Chat",
      done: messages.length > 0,
      to: "/chat"
    },
    {
      label: "Generate Flashcards, Study Plan, or Question Bank",
      done: notes.length >= 2,
      to: "/notes"
    }
  ];

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h1 className="text-xl font-bold">Student Study Dashboard</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track your notes, generate a Personal Knowledge Summary, and launch revision tools.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={seedingDemo}
            onClick={handleSeedDemoNotes}
            className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            {seedingDemo ? "Seeding..." : "Load Demo Sample Notes"}
          </button>
          <button
            type="button"
            onClick={handleBuildKnowledgeSummary}
            className="rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            Personal Knowledge Summary
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
          {notice}
        </div>
      )}

      {/* KPI Summary Cards */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-white dark:bg-slate-900" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500">Total Saved Notes</div>
            <div className="mt-1 text-2xl font-bold">{notes.length}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500">Active Subjects</div>
            <div className="mt-1 text-2xl font-bold">{subjectsCount}</div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500">Study Sessions</div>
            <div className="mt-1 text-2xl font-bold">{messages.length}</div>
          </div>
        </div>
      )}

      {/* Personal Knowledge Summary Output */}
      {knowledgeSummary && (
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 text-xs dark:border-indigo-900 dark:bg-indigo-950/40">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-bold text-indigo-900 dark:text-indigo-200">
              Personal Knowledge Summary
            </span>
            <button
              type="button"
              onClick={() => setKnowledgeSummary("")}
              className="text-indigo-700 underline dark:text-indigo-300"
            >
              Close
            </button>
          </div>
          <div className="whitespace-pre-wrap leading-relaxed">{knowledgeSummary}</div>
        </div>
      )}

      {/* Onboarding Checklist + What's New */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-sm font-bold">Getting Started Checklist</h2>
          <div className="space-y-2.5">
            {onboardingSteps.map((step, idx) => (
              <Link
                key={idx}
                to={step.to}
                className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 text-xs hover:border-indigo-400 dark:border-slate-800"
              >
                <span className={step.done ? "line-through text-slate-400" : "font-medium"}>
                  {step.label}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    step.done
                      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                      : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {step.done ? "Done ✓" : "Start →"}
                </span>
              </Link>
            ))}
          </div>
        </div>

        {/* In-App Feedback Widget */}
        <form
          onSubmit={handleSendAppFeedback}
          className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">Send Product Feedback</h2>
            <select
              value={feedbackType}
              onChange={(e) => setFeedbackType(e.target.value)}
              aria-label="Feedback category"
              className="rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="Suggestion">Suggestion</option>
              <option value="Bug Report">Bug Report</option>
              <option value="AI Quality">AI Quality</option>
            </select>
          </div>
          <textarea
            rows={3}
            value={feedbackText}
            onChange={(e) => setFeedbackText(e.target.value)}
            placeholder="Report a bug or suggest a study feature..."
            className="resize-none rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
          />
          {feedbackSent && (
            <p className="text-[11px] text-emerald-700 dark:text-emerald-300">{feedbackSent}</p>
          )}
          <button
            type="submit"
            className="self-end rounded-xl bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-700"
          >
            Submit Feedback
          </button>
        </form>
      </div>
    </div>
  );
}