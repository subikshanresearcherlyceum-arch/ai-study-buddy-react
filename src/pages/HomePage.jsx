import { Link } from "react-router-dom";
import Hero from "../components/Hero";
import Features from "../components/Features";
import HowItWorks from "../components/HowItWorks";
import Testimonials from "../components/Testimonials";
import FAQ from "../components/FAQ";
import ContactForm from "../components/ContactForm";
import CTASection from "../components/CTASection";

export default function HomePage({ onOpenModal }) {
  return (
    <>
      <Hero onOpenModal={onOpenModal} />

      {/* Notes Dashboard Callout Strip */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 -mt-8 relative z-10">
        <div className="bg-white dark:bg-gray-900 border border-teal-200/80 dark:border-teal-800/80 rounded-2xl p-5 sm:p-6 shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
              Core Study Workspace
            </p>
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white">
              Organize, Filter &amp; Export Your Study Notes
            </h2>
            <p className="text-sm text-gray-600 dark:text-gray-300">
              Mark important concepts, track revisions, and save everything in your browser.
            </p>
          </div>
          <Link
            to="/notes"
            className="w-full sm:w-auto text-center shrink-0 bg-teal-600 hover:bg-teal-700 text-white px-5 py-2.5 rounded-xl text-sm font-semibold transition"
          >
            Open Notes Dashboard →
          </Link>
        </div>
      </section>

      <Features onOpenModal={onOpenModal} />
      <HowItWorks />
      <Testimonials />
      <FAQ />
      <ContactForm />
      <CTASection onOpenModal={onOpenModal} />
    </>
  );
}