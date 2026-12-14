export default function CTASection({ onOpenModal }) {
  return (
    <section className="py-16 md:py-20 bg-teal-700 dark:bg-teal-900 text-white transition-colors">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
        <h2 className="text-3xl sm:text-4xl font-bold mb-4">
          Ready to Upgrade Your Study Routine?
        </h2>
        <p className="text-teal-100 text-base sm:text-lg mb-8 max-w-2xl mx-auto leading-relaxed">
          Start asking better questions, capturing clear summaries, and keeping your study notes organized in one workspace.
        </p>
        <button
          type="button"
          onClick={() =>
            onOpenModal({
              title: "Start Learning Today",
              message:
                "AI Study Buddy onboarding is right around the corner! Use the interest form above to save your subject preferences while we finish rolling out interactive sessions.",
            })
          }
          className="bg-white text-teal-800 hover:bg-teal-50 px-8 py-3.5 rounded-xl text-base sm:text-lg font-semibold shadow-md hover:shadow-xl hover:-translate-y-0.5 active:translate-y-0 transition duration-200"
        >
          Start Learning Today
        </button>
      </div>
    </section>
  );
}