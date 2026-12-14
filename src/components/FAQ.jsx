import { useState } from "react";

const FAQ_ITEMS = [
  {
    id: 1,
    question: "What subjects can I study with AI Study Buddy?",
    answer:
      "You can ask questions, generate summaries, and organize notes across programming, mathematics, science, business, and general coursework.",
  },
  {
    id: 2,
    question: "How does the note-saving feature help during exams?",
    answer:
      "You can keep concise explanations and key takeaways grouped by topic so you can review high-yield points without rereading full lectures.",
  },
  {
    id: 3,
    question: "Can I use AI Study Buddy on my phone as well as my laptop?",
    answer:
      "Yes. The interface is built to adapt smoothly across mobile phones, tablets, and desktop screens in both light and dark modes.",
  },
  {
    id: 4,
    question: "Where are my notes and preferences stored?",
    answer:
      "Your study notes, preferred subject, theme, and submitted feedback are saved locally in your browser's localStorage so they stay available across refreshes.",
  },
];

export default function FAQ({ singleOpenDefault = true }) {
  const [singleOpen, setSingleOpen] = useState(singleOpenDefault);
  const [openIds, setOpenIds] = useState({ 1: true });

  const handleModeSwitch = (nextSingleOpen) => {
    setSingleOpen(nextSingleOpen);
    if (nextSingleOpen) {
      const firstOpenId = Object.keys(openIds).find((k) => openIds[k]);
      setOpenIds(firstOpenId ? { [firstOpenId]: true } : {});
    }
  };

  const toggleItem = (id) => {
    if (singleOpen) {
      setOpenIds((prev) => (prev[id] ? {} : { [id]: true }));
    } else {
      setOpenIds((prev) => ({
        ...prev,
        [id]: !prev[id],
      }));
    }
  };

  return (
    <section
      id="faq"
      className="py-16 md:py-20 bg-white dark:bg-gray-900 border-t border-gray-100 dark:border-gray-800 transition-colors"
    >
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-8">
          <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-3">
            Frequently Asked Questions
          </h2>
          <p className="text-gray-600 dark:text-gray-300 text-base sm:text-lg mb-5">
            Quick answers to common questions about AI Study Buddy.
          </p>

          <div className="inline-flex rounded-xl p-1 bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs font-semibold">
            <button
              type="button"
              onClick={() => handleModeSwitch(true)}
              className={`px-3 py-1.5 rounded-lg transition ${
                singleOpen
                  ? "bg-teal-600 text-white"
                  : "text-gray-600 dark:text-gray-300"
              }`}
            >
              One at a time
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch(false)}
              className={`px-3 py-1.5 rounded-lg transition ${
                !singleOpen
                  ? "bg-teal-600 text-white"
                  : "text-gray-600 dark:text-gray-300"
              }`}
            >
              Allow multiple
            </button>
          </div>
        </div>

        <div className="space-y-4">
          {FAQ_ITEMS.map((item) => {
            const isOpen = Boolean(openIds[item.id]);
            return (
              <div
                key={item.id}
                className="bg-gray-50 dark:bg-gray-800/70 border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden hover:border-teal-300 dark:hover:border-teal-600 transition"
              >
                <button
                  type="button"
                  onClick={() => toggleItem(item.id)}
                  aria-expanded={isOpen}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 font-semibold text-gray-900 dark:text-white cursor-pointer"
                >
                  <span>{item.question}</span>
                  <span
                    className={`text-teal-600 dark:text-teal-400 text-xl font-normal transition-transform duration-200 ${
                      isOpen ? "rotate-45" : ""
                    }`}
                  >
                    +
                  </span>
                </button>

                {isOpen && (
                  <div className="px-5 pb-5 text-gray-600 dark:text-gray-300 leading-relaxed border-t border-gray-200/70 dark:border-gray-700/70 pt-3">
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}