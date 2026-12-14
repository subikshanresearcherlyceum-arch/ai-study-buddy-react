import { useState, useEffect, useRef } from "react";
import { useLocalStorage } from "../hooks/useLocalStorage";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_MESSAGE_LENGTH = 500;

function formatTimestamp(isoString) {
  try {
    return new Date(isoString).toLocaleString([], {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return isoString;
  }
}

export default function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [course, setCourse] = useState("");
  const [message, setMessage] = useState("");

  const [error, setError] = useState("");
  const [toastMessage, setToastMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPrevious, setShowPrevious] = useState(true);

  const [submissions, setSubmissions] = useLocalStorage(
    "ai-study-buddy-interest-submissions",
    []
  );

  const cooldownTimerRef = useRef(null);
  const toastTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const triggerToast = (text) => {
    setToastMessage(text);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage("");
    }, 4500);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedCourse = course.trim();
    const trimmedMessage = message.trim();

    if (!trimmedName || !trimmedEmail || !trimmedCourse || !trimmedMessage) {
      setError("Please fill out all required fields before submitting.");
      return;
    }

    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setError("Please enter a valid email address (for example, name@example.com).");
      return;
    }

    setError("");
    setIsSubmitting(true);

    const now = Date.now();
    const newEntry = {
      id: `sub-${now}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmedName,
      email: trimmedEmail,
      course: trimmedCourse,
      message: trimmedMessage,
      submittedAt: new Date(now).toISOString(),
    };

    setSubmissions((prev) => [newEntry, ...prev]);
    setName("");
    setEmail("");
    setCourse("");
    setMessage("");
    setShowPrevious(true);
    triggerToast("Interest submitted! Your entry is saved locally and added to your history below.");

    cooldownTimerRef.current = setTimeout(() => {
      setIsSubmitting(false);
    }, 900);
  };

  return (
    <section id="interest-form" className="py-16 md:py-20 max-w-4xl mx-auto px-4 sm:px-6 relative">
      {/* Floating / Top Success Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-6 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-md z-40 bg-teal-700 text-white px-5 py-3.5 rounded-xl shadow-xl border border-teal-500/40 flex items-start justify-between gap-3"
        >
          <p className="text-sm font-medium leading-snug">{toastMessage}</p>
          <button
            type="button"
            onClick={() => setToastMessage("")}
            aria-label="Dismiss notification"
            className="text-teal-100 hover:text-white text-base leading-none"
          >
            ✕
          </button>
        </div>
      )}

      <div className="bg-white dark:bg-gray-900 rounded-2xl p-7 sm:p-10 shadow-sm border border-gray-100 dark:border-gray-800 transition-colors">
        <div className="text-center max-w-xl mx-auto mb-8">
          <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-3">
            Join Early Access &amp; Share Feedback
          </h2>
          <p className="text-gray-600 dark:text-gray-300 text-base">
            Let us know what subjects you are studying and get notified when new AI Study Buddy tools open up.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label
                htmlFor="interest-name"
                className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1.5"
              >
                Name *
              </label>
              <input
                id="interest-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                className="w-full px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500 transition"
              />
            </div>

            <div>
              <label
                htmlFor="interest-email"
                className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1.5"
              >
                Email *
              </label>
              <input
                id="interest-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500 transition"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="interest-course"
              className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1.5"
            >
              Course / Subject *
            </label>
            <input
              id="interest-course"
              type="text"
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              placeholder="e.g., AI & Data Science, DBMS, Algorithms"
              className="w-full px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500 transition"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="interest-message"
                className="block text-sm font-medium text-gray-700 dark:text-gray-200"
              >
                Message *
              </label>
              <span
                className={`text-xs font-medium ${
                  message.length >= MAX_MESSAGE_LENGTH
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-gray-400 dark:text-gray-500"
                }`}
              >
                {message.length} / {MAX_MESSAGE_LENGTH} characters
              </span>
            </div>
            <textarea
              id="interest-message"
              rows="4"
              maxLength={MAX_MESSAGE_LENGTH}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="What study challenges or features would help you most?"
              className="w-full px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500 transition resize-y"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="text-sm font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 px-4 py-3 rounded-lg"
            >
              {error}
            </p>
          )}

          {toastMessage && (
            <div
              role="status"
              className="text-sm font-semibold text-teal-900 dark:text-teal-100 bg-teal-50 dark:bg-teal-950/60 border border-teal-300 dark:border-teal-700 px-4 py-3.5 rounded-xl flex items-center justify-between gap-3"
            >
              <span>✓ {toastMessage}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full sm:w-auto bg-teal-600 hover:bg-teal-700 disabled:opacity-60 disabled:cursor-not-allowed text-white px-7 py-3 rounded-xl text-sm sm:text-base font-semibold shadow-sm hover:shadow-md active:scale-95 transition duration-200"
          >
            {isSubmitting ? "Saving..." : "Submit Interest"}
          </button>
        </form>

        {/* Previous Submissions Section — only shown once at least 1 submission exists */}
        {submissions.length > 0 && (
          <div className="mt-10 pt-8 border-t border-gray-200 dark:border-gray-800">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">
                View My Previous Submissions ({submissions.length})
              </h3>
              <button
                type="button"
                onClick={() => setShowPrevious((prev) => !prev)}
                className="text-xs sm:text-sm font-semibold text-teal-600 dark:text-teal-400 hover:underline"
              >
                {showPrevious ? "Hide" : "Show"}
              </button>
            </div>

            {showPrevious && (
              <div className="space-y-3">
                {submissions.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 rounded-xl bg-gray-50 dark:bg-gray-800/70 border border-gray-200/80 dark:border-gray-700/80 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500 dark:text-gray-400">
                      <span className="font-semibold text-teal-700 dark:text-teal-300">
                        {item.course}
                      </span>
                      <span>
                        ID: <code className="text-[11px]">{item.id}</code> ·{" "}
                        {formatTimestamp(item.submittedAt)}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-gray-900 dark:text-white">
                      {item.name} ({item.email})
                    </p>
                    <p className="text-sm text-gray-600 dark:text-gray-300 break-words">
                      {item.message}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}