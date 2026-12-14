import { Link } from "react-router-dom";
import { usePreferences } from "../context/PreferencesContext";

export default function Hero({ onOpenModal }) {
  const { preferences } = usePreferences();

  const handleStartLearning = () => {
    onOpenModal({
      title: `Focused Study — ${preferences.preferredSubject}`,
      message: `Your preferred subject is set to ${preferences.preferredSubject} (reminders ${
        preferences.notificationsEnabled ? "ON" : "OFF"
      }). Head to the Notes Dashboard to create, tag, filter, and export your study notes.`,
    });
  };

  return (
    <section className="bg-gradient-to-br from-teal-50 via-white to-gray-50 dark:from-gray-900 dark:via-gray-950 dark:to-gray-900 py-20 md:py-28 border-b border-gray-100 dark:border-gray-800 transition-colors">
      <div className="max-w-4xl mx-auto text-center px-4 sm:px-6">
        <span className="inline-block bg-teal-100 dark:bg-teal-900/50 text-teal-700 dark:text-teal-300 text-xs sm:text-sm font-semibold px-4 py-1.5 rounded-full mb-5">
          Focused on {preferences.preferredSubject}
        </span>
        <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 dark:text-white mb-6 tracking-tight leading-tight">
          Study Smarter with AI
        </h1>
        <p className="text-base sm:text-xl text-gray-600 dark:text-gray-300 mb-8 max-w-2xl mx-auto leading-relaxed">
          Ask questions, get clear explanations, and manage your {preferences.preferredSubject} study notes — all in one clean workspace.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            to="/notes"
            className="w-full sm:w-auto bg-teal-600 hover:bg-teal-700 text-white px-8 py-3.5 rounded-xl text-base sm:text-lg font-medium shadow-sm hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0 transition duration-200"
          >
            Go to Notes Dashboard
          </Link>
          <button
            type="button"
            onClick={handleStartLearning}
            className="w-full sm:w-auto px-7 py-3.5 rounded-xl text-base sm:text-lg font-medium text-teal-700 dark:text-teal-300 bg-white dark:bg-gray-900 border border-teal-200 dark:border-teal-800 hover:bg-teal-50 dark:hover:bg-gray-800 transition duration-200"
          >
            Quick Guide
          </button>
        </div>
      </div>
    </section>
  );
}