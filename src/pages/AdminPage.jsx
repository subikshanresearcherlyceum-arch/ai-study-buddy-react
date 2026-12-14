import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function AdminPage() {
  const { token, isAdmin } = useAuth();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    let active = true;
    (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/admin/stats`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (active) setError(data?.error || "Access denied.");
          return;
        }
        if (active) setStats(data);
      } catch {
        if (active) setError("Could not reach admin endpoint.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
      <div>
        <span className="inline-block bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-semibold px-3.5 py-1 rounded-full mb-2">
          Read-Only System Overview
        </span>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
          Admin Analytics
        </h1>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-gray-100 dark:bg-gray-800 animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 rounded-2xl p-6 text-sm text-amber-900 dark:text-amber-200 space-y-1">
          <p className="font-bold">{error}</p>
          <p className="text-xs opacity-80">
            Set <code className="font-mono">ADMIN_EMAIL</code> in backend environment variables to match your admin account email ({isAdmin ? "Admin" : "Student role active"}).
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-gray-900 rounded-2xl p-5 border border-gray-200 dark:border-gray-800">
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.totalUsers}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">Total Users</p>
            </div>
            <div className="bg-white dark:bg-gray-900 rounded-2xl p-5 border border-gray-200 dark:border-gray-800">
              <p className="text-2xl font-bold text-teal-600 dark:text-teal-400">{stats.totalNotes}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">Total Active Notes</p>
            </div>
            <div className="bg-white dark:bg-gray-900 rounded-2xl p-5 border border-gray-200 dark:border-gray-800">
              <p className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">{stats.totalConversations}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">Total Conversations</p>
            </div>
            <div className="bg-white dark:bg-gray-900 rounded-2xl p-5 border border-gray-200 dark:border-gray-800">
              <p className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                {stats.estimatedTokensUsed}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Estimated AI Tokens ({stats.totalAiRequests} calls)
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-900 rounded-2xl p-6 border border-gray-200 dark:border-gray-800 space-y-3">
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">
              Recent Registrations
            </h2>
            <div className="divide-y divide-gray-200 dark:divide-gray-800 text-sm">
              {(stats.recentRegistrations || []).map((u) => (
                <div key={u.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-gray-900 dark:text-white">{u.name}</span>{" "}
                    <span className="text-gray-500 dark:text-gray-400">({u.email})</span>
                  </div>
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800">
                    {u.role || "student"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}