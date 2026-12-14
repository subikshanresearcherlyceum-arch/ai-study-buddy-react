import { useState } from "react";

export default function QuizModal({ isOpen, noteTitle, questions = [], onClose }) {
  const [revealedIndex, setRevealedIndex] = useState({});

  if (!isOpen) return null;

  const toggleReveal = (idx) => {
    setRevealedIndex((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Generated Quiz"
    >
      <div className="bg-white dark:bg-gray-900 rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 border border-gray-200 dark:border-gray-800 space-y-5 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
              AI Study Quiz
            </span>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mt-0.5">
              {noteTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-200"
          >
            Close
          </button>
        </div>

        <div className="space-y-4">
          {questions.map((q, idx) => {
            const isRevealed = Boolean(revealedIndex[idx]);
            return (
              <div
                key={idx}
                className="p-4 rounded-xl bg-gray-50 dark:bg-gray-800/70 border border-gray-200 dark:border-gray-700 space-y-2.5"
              >
                <p className="text-sm font-semibold text-gray-900 dark:text-white">
                  {idx + 1}. {q.question}
                </p>

                {Array.isArray(q.options) && q.options.length > 0 && (
                  <ul className="space-y-1.5 pl-2 text-xs sm:text-sm text-gray-700 dark:text-gray-300">
                    {q.options.map((opt, oIdx) => (
                      <li key={oIdx}>• {opt}</li>
                    ))}
                  </ul>
                )}

                <button
                  type="button"
                  onClick={() => toggleReveal(idx)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white"
                >
                  {isRevealed ? "Hide Answer" : "Reveal Answer"}
                </button>

                {isRevealed && (
                  <div className="p-3 rounded-lg bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-xs sm:text-sm space-y-1">
                    <p className="font-bold text-teal-800 dark:text-teal-200">
                      Answer: {q.answer}
                    </p>
                    {q.explanation && (
                      <p className="text-gray-700 dark:text-gray-300">{q.explanation}</p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}