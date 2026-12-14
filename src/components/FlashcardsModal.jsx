import { useState, useEffect } from "react";

export default function FlashcardsModal({
  isOpen,
  noteTitle,
  cards = [],
  onClose,
  onCompleteDeck,
}) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [results, setResults] = useState({});
  const [celebrated, setCelebrated] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIndex(0);
      setFlipped(false);
      setResults({});
      setCelebrated(false);
    }
  }, [isOpen, cards]);

  if (!isOpen || !Array.isArray(cards) || cards.length === 0) return null;

  const currentCard = cards[index] || cards[0];
  const knownCount = Object.values(results).filter((v) => v === "know").length;
  const reviewCount = Object.values(results).filter((v) => v === "dont_know").length;
  const answeredCount = Object.keys(results).length;

  const markCard = (status) => {
    const nextResults = { ...results, [index]: status };
    setResults(nextResults);
    setFlipped(false);

    if (index < cards.length - 1) {
      setIndex((prev) => prev + 1);
    } else if (!celebrated) {
      setCelebrated(true);
      onCompleteDeck?.({
        known: Object.values(nextResults).filter((v) => v === "know").length,
        total: cards.length,
      });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Flashcards for ${noteTitle}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
    >
      <div className="bg-white dark:bg-gray-900 rounded-2xl max-w-xl w-full p-6 border border-gray-200 dark:border-gray-800 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 mb-1">
              Active Recall Flashcards
            </span>
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">{noteTitle}</h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Card {index + 1} of {cards.length} · Know: {knownCount} · Review: {reviewCount}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close flashcards modal"
            className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-200"
          >
            Close
          </button>
        </div>

        <div
          onClick={() => setFlipped((f) => !f)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setFlipped((f) => !f);
            }
          }}
          className="min-h-52 rounded-2xl p-6 border-2 border-dashed border-teal-500/50 bg-gray-50 dark:bg-gray-800/80 cursor-pointer flex flex-col justify-between transition-all hover:border-teal-500"
        >
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide">
            <span className={flipped ? "text-emerald-500" : "text-teal-500"}>
              {flipped ? "Back — Answer" : "Front — Question"}
            </span>
            <span className="text-gray-400">Click card to flip</span>
          </div>

          <p className="text-base sm:text-lg font-medium text-gray-900 dark:text-white text-center my-4 whitespace-pre-line">
            {flipped ? currentCard.back : currentCard.front}
          </p>

          <div className="text-center text-xs text-gray-500 dark:text-gray-400">
            {results[index] === "know"
              ? "Marked as: Know"
              : results[index] === "dont_know"
              ? "Marked as: Don't Know"
              : "Tap to reveal answer"}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => markCard("dont_know")}
            className="py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs sm:text-sm font-semibold transition"
          >
            Don&apos;t Know (Review Again)
          </button>
          <button
            type="button"
            onClick={() => markCard("know")}
            className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold transition"
          >
            I Know This
          </button>
        </div>

        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            disabled={index === 0}
            onClick={() => {
              setFlipped(false);
              setIndex((i) => Math.max(0, i - 1));
            }}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold border border-gray-300 dark:border-gray-700 disabled:opacity-40"
          >
            ← Previous
          </button>

          {celebrated || answeredCount === cards.length ? (
            <span className="text-xs font-bold text-emerald-500">
              🎉 Deck Complete! ({knownCount}/{cards.length} mastered)
            </span>
          ) : (
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {answeredCount}/{cards.length} rated
            </span>
          )}

          <button
            type="button"
            disabled={index === cards.length - 1}
            onClick={() => {
              setFlipped(false);
              setIndex((i) => Math.min(cards.length - 1, i + 1));
            }}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold border border-gray-300 dark:border-gray-700 disabled:opacity-40"
          >
            Next →
          </button>
        </div>
      </div>
    </div>
  );
}