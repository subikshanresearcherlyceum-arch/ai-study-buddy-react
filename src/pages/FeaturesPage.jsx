import Features from "../components/Features";
import HowItWorks from "../components/HowItWorks";
import CTASection from "../components/CTASection";

export default function FeaturesPage({ onOpenModal }) {
  return (
    <>
      <section className="bg-gradient-to-br from-teal-50 via-white to-gray-50 dark:from-gray-900 dark:via-gray-950 dark:to-gray-900 py-14 border-b border-gray-100 dark:border-gray-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
          <span className="inline-block bg-teal-100 dark:bg-teal-900/50 text-teal-700 dark:text-teal-300 text-xs font-semibold px-3.5 py-1 rounded-full mb-4">
            Capabilities &amp; Workflow
          </span>
          <h1 className="text-3xl sm:text-5xl font-bold text-gray-900 dark:text-white mb-4">
            Explore AI Study Buddy Features
          </h1>
          <p className="text-gray-600 dark:text-gray-300 text-base sm:text-lg max-w-2xl mx-auto">
            Click “Learn More” on any capability card to inspect how AI Study Buddy streamlines your daily study sessions.
          </p>
        </div>
      </section>
      <Features onOpenModal={onOpenModal} />
      <HowItWorks />
      <CTASection onOpenModal={onOpenModal} />
    </>
  );
}