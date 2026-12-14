const STEPS = [
  {
    number: 1,
    title: "Ask your question",
    description:
      "Type a topic, problem, or concept you are stuck on in plain, everyday words.",
  },
  {
    number: 2,
    title: "Get AI explanation",
    description:
      "Receive structured explanations and crisp summaries tailored to make sense quickly.",
  },
  {
    number: 3,
    title: "Save and revise later",
    description:
      "Bookmark key answers and notes so you can review them effortlessly before tests.",
  },
];

export default function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="py-16 md:py-20 bg-white dark:bg-gray-900 border-y border-gray-100 dark:border-gray-800 transition-colors"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-3">
            How It Works
          </h2>
          <p className="text-gray-600 dark:text-gray-300 text-base sm:text-lg">
            Go from confusion to clarity in three simple steps.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
          {STEPS.map((step) => (
            <div
              key={step.number}
              className="p-7 sm:p-8 rounded-2xl bg-teal-50/50 dark:bg-gray-800/70 border border-teal-100 dark:border-gray-700 hover:shadow-md transition duration-200"
            >
              <div className="w-11 h-11 rounded-full bg-teal-600 text-white font-bold flex items-center justify-center text-lg mb-5">
                {step.number}
              </div>
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                {step.title}
              </h3>
              <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}