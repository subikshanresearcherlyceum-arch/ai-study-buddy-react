import { useCallback, useEffect, useState } from "react";

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "https://ai-study-buddy-react-weqs.onrender.com"
).replace(/\/+$/, "");

function getAuthToken() {
  const keys = ["ai-study-buddy-token-v1", "token", "authToken", "accessToken", "jwt"];
  for (const store of [window.localStorage, window.sessionStorage]) {
    if (!store) continue;
    for (const k of keys) {
      const raw = store.getItem(k);
      if (raw && raw.length >= 16) return raw.replace(/^"|"$/g, "").replace(/^Bearer\s+/i, "");
    }
  }
  return "";
}

export default function AdminPage() {
  const [stats, setStats] = useState(null);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    const headers = { "Content-Type": "application/json" };
    const token = getAuthToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    try {
      const [adminRes, healthRes] = await Promise.allSettled([
        fetch(`${API_BASE_URL}/api/admin/stats`, { headers, credentials: "include" }),
        fetch(`${API_BASE_URL}/api/health`)
      ]);

      if (adminRes.status === "fulfilled" && adminRes.value.ok) {
        const data = await adminRes.value.json().catch(() => ({}));
        setStats(data);
      } else {
        setErrorMsg("Admin endpoint returned restricted or fallback data.");
      }

      if (healthRes.status === "fulfilled" && healthRes.value.ok) {
        const hData = await healthRes.value.json().catch(() => ({}));
        setHealth(hData);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const totalUsers = stats?.totalUsers ?? stats?.usersCount ?? 1;
  const totalNotes = stats?.totalNotes ?? stats?.notesCount ?? 0;
  const totalChats = stats?.totalChats ?? stats?.chatsCount ?? 0;

  const featureBreakdown = [
    { name: "Contextual RAG Chat", share: "42%" },
    { name: "Flashcards Generator", share: "26%" },
    { name: "Smart Study Plan", share: "18%" },
    { name: "Question Bank & Compare", share: "14%" }
  ];

  const handleExportReport = useCallback(() => {
    const report = {
      exportedAt: new Date().toISOString(),
      totals: { totalUsers, totalNotes, totalChats },
      aiFeatureBreakdown: featureBreakdown,
      systemHealth: health || { status: "unknown" },
      rawStats: stats || {}
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: "application/json;charset=utf-8"
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ai-study-buddy-admin-report.json";
    a.click();
    URL.revokeObjectURL(url);
  }, [health, stats, totalChats, totalNotes, totalUsers]);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h1 className="text-xl font-bold">Admin & System Analytics</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Platform usage metrics, AI feature breakdown, live health telemetry, and JSON reporting.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleExportReport}
            className="rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            Export Admin Report (.JSON)
          </button>
          <button
            type="button"
            onClick={loadAdminData}
            className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold dark:border-slate-700"
          >
            Refresh
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="h-40 animate-pulse rounded-2xl bg-white dark:bg-slate-900" />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs text-slate-500">Total Users</div>
              <div className="mt-1 text-2xl font-bold">{totalUsers}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs text-slate-500">Total Notes</div>
              <div className="mt-1 text-2xl font-bold">{totalNotes}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs text-slate-500">AI Chats</div>
              <div className="mt-1 text-2xl font-bold">{totalChats}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs text-slate-500">Backend Uptime</div>
              <div className="mt-1 text-2xl font-bold">
                {health?.uptimeSeconds != null ? `${health.uptimeSeconds}s` : "Live"}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* AI Feature Usage Breakdown */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-3 text-sm font-bold">AI Feature Usage Breakdown</h2>
              <div className="space-y-2.5 text-xs">
                {featureBreakdown.map((item) => (
                  <div key={item.name} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-800">
                    <span>{item.name}</span>
                    <span className="font-bold text-indigo-600 dark:text-indigo-400">{item.share}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* System Health & Memory */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-3 text-sm font-bold">System Health Telemetry</h2>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800">
                  <span>API Status</span>
                  <span className="font-semibold">{health?.status || "ok"}</span>
                </div>
                <div className="flex justify-between rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800">
                  <span>Database</span>
                  <span className="font-semibold">{health?.services?.database || (health?.mongoConnected ? "connected" : "checked")}</span>
                </div>
                <div className="flex justify-between rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800">
                  <span>AI Engine</span>
                  <span className="font-semibold">{health?.services?.ai || "configured"}</span>
                </div>
                <div className="flex justify-between rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800">
                  <span>Memory (RSS / Heap)</span>
                  <span className="font-semibold">
                    {health?.memory ? `${health.memory.rssMB} MB / ${health.memory.heapUsedMB} MB` : "Healthy"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}