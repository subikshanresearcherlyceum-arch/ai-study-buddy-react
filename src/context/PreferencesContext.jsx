import { createContext, useContext, useState, useEffect, useCallback } from "react";

const PreferencesContext = createContext(null);

const STORAGE_KEY = "ai-study-buddy-preferences";

const DEFAULT_PREFERENCES = {
  preferredSubject: "AI & Data Science",
  darkMode: false,
  notificationsEnabled: true,
};

function readInitialPreferences() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw);
    return {
      preferredSubject:
        typeof parsed.preferredSubject === "string" && parsed.preferredSubject.trim()
          ? parsed.preferredSubject
          : DEFAULT_PREFERENCES.preferredSubject,
      darkMode: Boolean(parsed.darkMode),
      notificationsEnabled:
        typeof parsed.notificationsEnabled === "boolean"
          ? parsed.notificationsEnabled
          : DEFAULT_PREFERENCES.notificationsEnabled,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function PreferencesProvider({ children }) {
  const [preferences, setPreferences] = useState(readInitialPreferences);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    } catch {
      // Ignore storage quota errors
    }

    const root = document.documentElement;
    if (preferences.darkMode) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [preferences]);

  const setPreferredSubject = useCallback((subject) => {
    setPreferences((prev) => ({
      ...prev,
      preferredSubject: subject,
    }));
  }, []);

  const toggleDarkMode = useCallback(() => {
    setPreferences((prev) => ({
      ...prev,
      darkMode: !prev.darkMode,
    }));
  }, []);

  const toggleNotifications = useCallback(() => {
    setPreferences((prev) => ({
      ...prev,
      notificationsEnabled: !prev.notificationsEnabled,
    }));
  }, []);

  return (
    <PreferencesContext.Provider
      value={{
        preferences,
        isDark: preferences.darkMode,
        setPreferredSubject,
        toggleDarkMode,
        toggleNotifications,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error("usePreferences must be used inside PreferencesProvider");
  }
  return ctx;
}