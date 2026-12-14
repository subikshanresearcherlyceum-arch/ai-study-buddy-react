import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useProfile } from "../context/ProfileContext";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function ProfilePage() {
  const { profile, isSavingProfile, saveProfile } = useProfile();
  const { user, token, deleteAccount } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState(profile.displayName || "");
  const [preferredTone, setPreferredTone] = useState(profile.preferredTone || "Simple");
  const [defaultCategory, setDefaultCategory] = useState(
    profile.defaultCategory || "AI & Data Science"
  );
  const [confirmDeleteAcc, setConfirmDeleteAcc] = useState(false);
  const [isDeletingAcc, setIsDeletingAcc] = useState(false);

  useEffect(() => {
    setDisplayName(profile.displayName || "");
    setPreferredTone(profile.preferredTone || "Simple");
    setDefaultCategory(profile.defaultCategory || "AI & Data Science");
  }, [profile]);

  const handleSave = async (e) => {
    e.preventDefault();
    const res = await saveProfile({ displayName, preferredTone, defaultCategory });
    if (res?.ok) {
      showToast(res.message || "Profile saved.");
    } else {
      showToast(res?.error || "Could not save profile.", "error");
    }
  };

  const handleResetStudyData = async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/data/reset`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        showToast("Cleared your study notes, chats, and AI history.");
      }
    } catch {
      showToast("Could not reset study data.", "error");
    }
  };

  const handleDeleteAccount = async () => {
    setIsDeletingAcc(true);
    try {
      await deleteAccount();
      showToast("Your account and data have been permanently deleted.");
      navigate("/auth", { replace: true });
    } catch (err) {
      showToast(err?.message || "Failed to delete account.", "error");
    } finally {
      setIsDeletingAcc(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
      <div>
        <span className="inline-block bg-teal-100 dark:bg-teal-900/50 text-teal-700 dark:text-teal-300 text-xs font-semibold px-3.5 py-1 rounded-full mb-2">
          Account &amp; Preferences
        </span>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
          Student Profile
        </h1>
        {user?.email && (
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Signed in as <span className="font-semibold">{user.email}</span>
          </p>
        )}
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white dark:bg-gray-900 rounded-2xl p-6 border border-gray-200/80 dark:border-gray-800 space-y-4"
      >
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">
            Display Name
          </label>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">
            Preferred AI Tone
          </label>
          <select
            value={preferredTone}
            onChange={(e) => setPreferredTone(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm"
          >
            <option value="Simple">Simple</option>
            <option value="Detailed">Detailed</option>
            <option value="Exam-focused">Exam-focused</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">
            Default Subject Category
          </label>
          <input
            type="text"
            value={defaultCategory}
            onChange={(e) => setDefaultCategory(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={isSavingProfile}
          className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold"
        >
          {isSavingProfile ? "Saving..." : "Save Profile"}
        </button>
      </form>

      <div className="bg-white dark:bg-gray-900 rounded-2xl p-6 border border-red-200 dark:border-red-900/60 space-y-4">
        <h2 className="text-lg font-bold text-red-700 dark:text-red-400">
          Data &amp; Account Management
        </h2>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleResetStudyData}
            className="px-4 py-2 rounded-xl border border-amber-500 text-amber-700 dark:text-amber-300 text-xs sm:text-sm font-semibold"
          >
            Reset Study Data Only
          </button>

          {!confirmDeleteAcc ? (
            <button
              type="button"
              onClick={() => setConfirmDeleteAcc(true)}
              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-semibold"
            >
              Delete Account Permanently
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isDeletingAcc}
                onClick={handleDeleteAccount}
                className="px-4 py-2 rounded-xl bg-red-700 text-white text-xs sm:text-sm font-semibold"
              >
                {isDeletingAcc ? "Deleting..." : "Confirm Permanent Deletion"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteAcc(false)}
                className="px-3.5 py-2 rounded-xl border border-gray-300 dark:border-gray-700 text-xs sm:text-sm"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}