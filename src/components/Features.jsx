const FEATURES_DATA = [
  {
    id: "ask-questions",
    icon: "💡",
    title: "Ask Questions",
    description:
      "Get instant, clear answers to any study-related question, broken down step by step.",
    details:
      "Ask follow-up questions in plain English across computer science, mathematics, science, and humanities. AI Study Buddy adapts its explanations from beginner-friendly analogies to deep technical walkthroughs.",
  },
  {
    id: "clear-summaries",
    icon: "📝",
    title: "Get Clear Summaries",
    description:
      "Turn long articles, textbook chapters, and lecture transcripts into concise key takeaways.",
    details:
      "Paste dense study materials or lecture notes and extract structured bullet points, definitions, and formula highlights in seconds so you focus only on high-yield concepts.",
  },
  {
    id: "save-notes",
    icon: "🔖",
    title: "Save Your Notes",
    description:
      "Organize your AI explanations and personal study notes in one searchable place for exam review.",
    details:
      "Bookmark helpful explanations by subject or exam module, add your own annotations, and revisit a clean revision deck whenever test day approaches.",
  },
];

export default function Features({ onOpenModal }) {
  return (
    <section id="features" className="py-16 md:py-20 max-w-6xl mx-auto px-4 sm:px-6">
      <div className="text-center max-w-2xl mx-auto mb-12">
        <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-3">
          Built for Focused Learning
        </h2>
        <p className="text-gray-600 dark:text-gray-300 text-base sm:text-lg">
          Everything you need to understand tough concepts faster and keep your revision organized.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
        {FEATURES_DATA.map((feature) => (
          <div
            key={feature.id}
            className="bg-white dark:bg-gray-900 p-7 sm:p-8 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 hover:shadow-md hover:border-teal-200 dark:hover:border-teal-700 transition duration-200 flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 bg-teal-100 dark:bg-teal-900/50 text-teal-700 dark:text-teal-300 rounded-xl flex items-center justify-center text-2xl mb-5">
                {feature.icon}
              </div>
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                {feature.title}
              </h3>
              <p className="text-gray-600 dark:text-gray-300 leading-relaxed mb-6">
                {feature.description}
              </p>
            </div>

            <div>
              <button
                type="button"
                onClick={() =>
                  onOpenModal({
                    title: feature.title,
                    message: feature.details,
                  })
                }
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-600 dark:text-teal-400 hover:text-teal-700 dark:hover:text-teal-300 transition"
              >
                <span>Learn More</span>
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}