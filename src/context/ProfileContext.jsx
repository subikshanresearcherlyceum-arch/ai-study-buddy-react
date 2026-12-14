import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useAuth } from "./AuthContext";

const ProfileContext = createContext(null);
const PROFILE_STORAGE_KEY = "ai-study-buddy-profile-v1";
const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const DEFAULT_PROFILE = {
  displayName: "Student",
  preferredTone: "Simple",
  defaultCategory: "AI & Data Science",
};

export function ProfileProvider({ children }) {
  const { token, user, isAuthenticated } = useAuth();
  const [profile, setProfile] = useState(() => ({
    ...DEFAULT_PROFILE,
    displayName: user?.name || "Student",
  }));
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  useEffect(() => {
    if (!isAuthenticated || !token) {
      setProfile({ ...DEFAULT_PROFILE, displayName: "Student" });
      return;
    }

    let active = true;
    (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/profile`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const data = await res.json();
        if (active && data?.profile) {
          setProfile((prev) => ({ ...prev, ...data.profile }));
        }
      } catch {
        // Keep fallback if offline
      }
    })();

    return () => {
      active = false;
    };
  }, [isAuthenticated, token]);

  useEffect(() => {
    try {
      window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore storage errors
    }
  }, [profile]);

  const saveProfile = useCallback(
    async (nextValues) => {
      const cleanName = String(nextValues?.displayName || "").trim();
      const cleanCategory = String(nextValues?.defaultCategory || "").trim();
      const cleanTone = ["Simple", "Detailed", "Exam-focused"].includes(
        nextValues?.preferredTone
      )
        ? nextValues.preferredTone
        : "Simple";

      if (!cleanName) {
        return { ok: false, error: "Display name cannot be empty." };
      }

      const nextProfile = {
        displayName: cleanName,
        preferredTone: cleanTone,
        defaultCategory: cleanCategory || "AI & Data Science",
      };

      setIsSavingProfile(true);
      setProfile(nextProfile);

      try {
        const res = await fetch(`${API_BASE_URL}/api/profile`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify(nextProfile),
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.profile) setProfile(data.profile);
        }
        return { ok: true, message: "Profile preferences saved." };
      } catch {
        return { ok: true, message: "Saved locally (backend offline)." };
      } finally {
        setIsSavingProfile(false);
      }
    },
    [token]
  );

  return (
    <ProfileContext.Provider value={{ profile, isSavingProfile, saveProfile }}>
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile() {
  const ctx = useContext(ProfileContext);
  if (!ctx) {
    throw new Error("useProfile must be used inside ProfileProvider");
  }
  return ctx;
}