import { useEffect } from "react";

export default function Modal({ isOpen, title, message, onClose }) {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-40 bg-gray-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div className="bg-white dark:bg-gray-900 rounded-2xl max-w-md w-full p-6 sm:p-7 shadow-xl border border-gray-100 dark:border-gray-800 transition-colors">
        <div className="flex items-start justify-between gap-4 mb-3">
          <h3
            id="modal-title"
            className="text-xl font-bold text-gray-900 dark:text-white"
          >
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 text-xl leading-none px-1 transition"
          >
            ✕
          </button>
        </div>
        <p className="text-gray-600 dark:text-gray-300 leading-relaxed mb-6">
          {message}
        </p>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="bg-teal-600 hover:bg-teal-700 text-white px-5 py-2.5 rounded-lg text-sm font-medium transition"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}