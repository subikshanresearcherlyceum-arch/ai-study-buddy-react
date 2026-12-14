import { useCallback, useEffect, useState } from "react";
import { useTheme } from "../context/ThemeContext";

const NAV_LINKS = [
  { label: "Home", href: "/" },
  { label: "Ask AI", href: "/chat" },
  { label: "Notes", href: "/notes" },
  { label: "Dashboard", href: "/dashboard" },
  { label: "Features", href: "/features" },
  { label: "Profile", href: "/profile" },
  { label: "About", href: "/about" },
  { label: "Admin", href: "/admin" }
];

function readStoredUserName() {
  if (typeof window === "undefined") return "";
  const keys = [
    "ai-study-buddy-user-v1",
    "user",
    "currentUser",
    "authUser",
    "profile"
  ];

  for (const key of keys) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      if (!raw.startsWith("{")) {
        if (raw.trim() && raw.trim() !== "null" && raw.trim() !== "undefined") {
          return raw.trim();
        }
        continue;
      }
      const parsed = JSON.parse(raw);
      const name =
        parsed?.name ||
        parsed?.fullName ||
        parsed?.username ||
        parsed?.user?.name ||
        parsed?.user?.username ||
        parsed?.email ||
        "";
      if (typeof name === "string" && name.trim()) {
        return name.trim();
      }
    } catch {
      // Ignore malformed JSON
    }
  }

  return window.localStorage.getItem("userName") || "";
}

function hasStoredToken() {
  if (typeof window === "undefined") return false;
  const keys = [
    "ai-study-buddy-token-v1",
    "token",
    "authToken",
    "accessToken",
    "jwt"
  ];
  return keys.some((k) => {
    const val = window.localStorage.getItem(k);
    return Boolean(val && val.trim() && val.trim() !== "null" && val.trim() !== "undefined");
  });
}

export default function Navbar() {
  const { dark, toggleTheme } = useTheme();
  const [userName, setUserName] = useState(readStoredUserName);
  const [loggedIn, setLoggedIn] = useState(hasStoredToken);
  const [currentPath, setCurrentPath] = useState(() =>
    typeof window !== "undefined" ? window.location.pathname : "/"
  );

  useEffect(() => {
    const syncAuthAndPath = () => {
      setUserName(readStoredUserName());
      setLoggedIn(hasStoredToken());
      setCurrentPath(window.location.pathname);
    };

    syncAuthAndPath();
    window.addEventListener("storage", syncAuthAndPath);
    window.addEventListener("popstate", syncAuthAndPath);
    return () => {
      window.removeEventListener("storage", syncAuthAndPath);
      window.removeEventListener("popstate", syncAuthAndPath);
    };
  }, []);

  const handleLogout = useCallback(() => {
    const keysToClear = [
      "ai-study-buddy-token-v1",
      "ai-study-buddy-user-v1",
      "token",
      "authToken",
      "accessToken",
      "jwt",
      "user",
      "currentUser",
      "authUser",
      "profile",
      "userName"
    ];

    for (const key of keysToClear) {
      try {
        window.localStorage.removeItem(key);
        window.sessionStorage.removeItem(key);
      } catch {
        // Ignore storage errors
      }
    }

    setUserName("");
    setLoggedIn(false);
    window.location.href = "/auth";
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 transition-colors">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3">
          <a
            href="/"
            className="text-lg font-extrabold tracking-tight text-indigo-600 dark:text-indigo-400"
          >
            AI Study Buddy
          </a>
          <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            AI &amp; Data Science
          </span>
        </div>

        <nav
          aria-label="Primary Navigation"
          className="flex flex-wrap items-center gap-1 sm:gap-2"
        >
          {NAV_LINKS.map((item) => {
            const isActive = currentPath === item.href;
            return (
              <a
                key={item.href}
                href={item.href}
                className={`rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${
                  isActive
                    ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-300"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <span>{dark ? "☀️" : "🌙"}</span>
            <span>{dark ? "Light" : "Dark"}</span>
          </button>

          {userName && (
            <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
              {userName}
            </span>
          )}

          {loggedIn ? (
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              Logout
            </button>
          ) : (
            <a
              href="/auth"
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
            >
              Sign In
            </a>
          )}
        </div>
      </div>
    </header>
  );
}