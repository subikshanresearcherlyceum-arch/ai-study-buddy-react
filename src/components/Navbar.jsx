import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { usePreferences } from "../context/PreferencesContext";

const NAV_ITEMS = [
  { to: "/", label: "Home" },
  { to: "/chat", label: "Ask AI" },
  { to: "/notes", label: "Notes" },
  { to: "/dashboard", label: "Dashboard" },
  { to: "/features", label: "Features" },
  { to: "/profile", label: "Profile" },
  { to: "/about", label: "About" },
];

export default function Navbar() {
  const { isAuthenticated, isAdmin, user, logout } = useAuth();
  const { preferences, setPreferences } = usePreferences();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate("/auth");
  };

  return (
    <header className="sticky top-0 z-30 bg-white/90 dark:bg-gray-950/90 backdrop-blur border-b border-gray-200 dark:border-gray-800">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="text-lg sm:text-xl font-extrabold text-teal-600 dark:text-teal-400 tracking-tight"
          >
            AI Study Buddy
          </Link>

          <select
            aria-label="Preferred subject"
            value={preferences.preferredSubject || "AI & Data Science"}
            onChange={(e) =>
              setPreferences((prev) => ({ ...prev, preferredSubject: e.target.value }))
            }
            className="hidden md:block px-2.5 py-1 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-xs font-medium"
          >
            <option value="AI & Data Science">AI &amp; Data Science</option>
            <option value="DBMS">DBMS</option>
            <option value="Algorithms">Algorithms</option>
            <option value="Web Dev">Web Dev</option>
          </select>
        </div>

        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-4 text-sm font-medium">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                isActive
                  ? "text-teal-600 dark:text-teal-400 font-semibold"
                  : "text-gray-700 dark:text-gray-300 hover:text-teal-600 dark:hover:text-teal-400"
              }
            >
              {item.label}
            </NavLink>
          ))}
          {isAdmin && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                isActive
                  ? "text-indigo-600 dark:text-indigo-400 font-semibold"
                  : "text-gray-700 dark:text-gray-300 hover:text-indigo-600"
              }
            >
              Admin
            </NavLink>
          )}
        </nav>

        <div className="hidden lg:flex items-center gap-2.5">
          {isAuthenticated ? (
            <>
              <span className="text-xs font-medium text-gray-500 dark:text-gray-400 max-w-28 truncate">
                {user?.name}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="px-3.5 py-1.5 rounded-xl border border-gray-300 dark:border-gray-700 text-xs font-semibold text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                Logout
              </button>
            </>
          ) : (
            <Link
              to="/auth"
              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
            >
              Sign In
            </Link>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
          className="lg:hidden px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-700 text-xs font-semibold"
        >
          {mobileOpen ? "Close" : "Menu"}
        </button>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950 px-4 py-3 space-y-2">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className="block py-1.5 text-sm font-medium text-gray-800 dark:text-gray-200"
            >
              {item.label}
            </NavLink>
          ))}
          {isAdmin && (
            <NavLink
              to="/admin"
              onClick={() => setMobileOpen(false)}
              className="block py-1.5 text-sm font-semibold text-indigo-600 dark:text-indigo-400"
            >
              Admin
            </NavLink>
          )}
          <div className="pt-2 border-t border-gray-200 dark:border-gray-800">
            {isAuthenticated ? (
              <button
                type="button"
                onClick={handleLogout}
                className="w-full py-2 rounded-xl bg-gray-100 dark:bg-gray-800 text-xs font-semibold"
              >
                Logout ({user?.name})
              </button>
            ) : (
              <Link
                to="/auth"
                onClick={() => setMobileOpen(false)}
                className="block w-full text-center py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold"
              >
                Sign In / Register
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}