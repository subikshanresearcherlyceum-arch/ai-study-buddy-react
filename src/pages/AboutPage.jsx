import { Link } from "react-router-dom";
import FAQ from "../components/FAQ";

export default function AboutPage() {
  return (
    <>
      <section className="py-16 md:py-24 max-w-4xl mx-auto px-4 sm:px-6">
        <span className="inline-block bg-teal-100 dark:bg-teal-900/50 text-teal-700 dark:text-teal-300 text-xs font-semibold px-3.5 py-1 rounded-full mb-4">
          About the Project
        </span>
        <h1 className="text-3xl sm:text-5xl font-bold text-gray-900 dark:text-white mb-6">
          Built to Make Studying Simpler and More Structured
        </h1>
        <p className="text-gray-600 dark:text-gray-300 text-base sm:text-lg leading-relaxed mb-6">
          AI Study Buddy is a student-focused learning companion designed to remove clutter from daily revision. Instead of switching across scattered notes and search tabs, students can ask targeted questions, turn dense chapters into clear summaries, and keep exam notes organized in one workspace.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 my-10">
          <div className="bg-white dark:bg-gray-900 p-6 rounded-2xl border border-gray-100 dark:border-gray-800">
            <h2 className="font-semibold text-gray-900 dark:text-white mb-1">Clarity First</h2>
            <p className="text-sm text-gray-600 dark:text-gray-300">
              Step-by-step explanations broken down into digestible concepts.
            </p>
          </div>
          <div className="bg-white dark:bg-gray-900 p-6 rounded-2xl border border-gray-100 dark:border-gray-800">
            <h2 className="font-semibold text-gray-900 dark:text-white mb-1">Built for Revision</h2>
            <p className="text-sm text-gray-600 dark:text-gray-300">
              Save high-yield summaries so exam prep stays fast and organized.
            </p>
          </div>
          <div className="bg-white dark:bg-gray-900 p-6 rounded-2xl border border-gray-100 dark:border-gray-800">
            <h2 className="font-semibold text-gray-900 dark:text-white mb-1">Modern Web Stack</h2>
            <p className="text-sm text-gray-600 dark:text-gray-300">
              Engineered with React, Vite, Tailwind CSS, and React Router.
            </p>
          </div>
        </div>

        <Link
          to="/"
          className="inline-flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-6 py-3 rounded-xl text-sm font-semibold transition"
        >
          <span>← Back to Home</span>
        </Link>
      </section>
      <FAQ />
    </>
  );
}