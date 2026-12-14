import { useState, useEffect, useCallback } from "react";

const TESTIMONIALS = [
  {
    id: 1,
    quote:
      "Instead of jumping across ten browser tabs, I get clear step-by-step breakdowns for tough topics and keep my summaries in one place.",
    name: "Ananya Nair",
    role: "Computer Science Student",
  },
  {
    id: 2,
    quote:
      "Turning long study chapters into clean key points saves me hours during exam week. The layout is super calm and easy to focus in.",
    name: "Karthik Menon",
    role: "Engineering Undergrad",
  },
  {
    id: 3,
    quote:
      "Saving my best explanations makes revision so much faster. I can quickly revisit concepts I struggled with earlier in the semester.",
    name: "Meera Krishnan",
    role: "Data Science Learner",
  },
];

export default function Testimonials() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const handlePrev = useCallback(() => {
    setActiveIndex((prev) => (prev === 0 ? TESTIMONIALS.length - 1 : prev - 1));
  }, []);

  const handleNext = useCallback(() => {
    setActiveIndex((prev) => (prev === TESTIMONIALS.length - 1 ? 0 : prev + 1));
  }, []);

  // Auto-slide every 4.5s unless paused by hover
  useEffect(() => {
    if (isPaused) return;
    const timer = setInterval(() => {
      handleNext();
    }, 4500);
    return () => clearInterval(timer);
  }, [isPaused, handleNext]);

  // Left/Right arrow keyboard navigation
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "ArrowLeft") {
        handlePrev();
      } else if (e.key === "ArrowRight") {
        handleNext();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handlePrev, handleNext]);

  const current = TESTIMONIALS[activeIndex];

  return (
    <section
      id="testimonials"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="py-16 md:py-20 max-w-6xl mx-auto px-4 sm:px-6"
    >
      <div className="text-center max-w-2xl mx-auto mb-12">
        <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-3">
          Loved by Students
        </h2>
        <p className="text-gray-600 dark:text-gray-300 text-base sm:text-lg">
          See how learners use AI Study Buddy to stay on top of coursework.
        </p>
      </div>

      {/* Mobile: Single Active Testimonial Card */}
      <div className="md:hidden">
        <div className="bg-white dark:bg-gray-900 p-7 rounded-2xl shadow-sm border border-teal-200 dark:border-teal-800 transition-colors">
          <p className="text-gray-700 dark:text-gray-200 leading-relaxed mb-6">
            “{current.quote}”
          </p>
          <div>
            <p className="font-semibold text-gray-900 dark:text-white">{current.name}</p>
            <p className="text-sm text-teal-700 dark:text-teal-400">{current.role}</p>
          </div>
        </div>
      </div>

      {/* Desktop: All Cards with Active Selection Highlight */}
      <div className="hidden md:grid md:grid-cols-3 gap-8">
        {TESTIMONIALS.map((item, idx) => {
          const isSelected = idx === activeIndex;
          return (
            <div
              key={item.id}
              onClick={() => setActiveIndex(idx)}
              className={`cursor-pointer p-8 rounded-2xl border transition duration-200 flex flex-col justify-between ${
                isSelected
                  ? "bg-white dark:bg-gray-900 border-teal-500 shadow-md ring-2 ring-teal-500/20"
                  : "bg-white dark:bg-gray-900 border-gray-100 dark:border-gray-800 shadow-sm opacity-80 hover:opacity-100"
              }`}
            >
              <p className="text-gray-700 dark:text-gray-200 leading-relaxed mb-6">
                “{item.quote}”
              </p>
              <div>
                <p className="font-semibold text-gray-900 dark:text-white">{item.name}</p>
                <p className="text-sm text-teal-700 dark:text-teal-400">{item.role}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Carousel Controls */}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
        <button
          type="button"
          onClick={handlePrev}
          aria-label="Previous testimonial"
          className="px-4 py-2 rounded-lg text-sm font-medium bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:border-teal-500 hover:text-teal-600 dark:hover:text-teal-400 transition"
        >
          ← Prev
        </button>

        <div className="flex items-center gap-2">
          {TESTIMONIALS.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={`View testimonial ${idx + 1}`}
              className={`h-2.5 rounded-full transition-all ${
                idx === activeIndex
                  ? "w-7 bg-teal-600 dark:bg-teal-400"
                  : "w-2.5 bg-gray-300 dark:bg-gray-700 hover:bg-teal-400"
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={handleNext}
          aria-label="Next testimonial"
          className="px-4 py-2 rounded-lg text-sm font-medium bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:border-teal-500 hover:text-teal-600 dark:hover:text-teal-400 transition"
        >
          Next →
        </button>
      </div>
    </section>
  );
}