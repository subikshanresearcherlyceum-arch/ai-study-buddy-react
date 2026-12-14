import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 py-8 mt-auto transition-colors">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-gray-500 dark:text-gray-400">
        <p>© 2026 AI Study Buddy — Built by Subikshan</p>
        <div className="flex items-center space-x-6">
          <Link to="/about" className="hover:text-teal-600 dark:hover:text-teal-400 transition">
            About
          </Link>
          <Link to="/features" className="hover:text-teal-600 dark:hover:text-teal-400 transition">
            Features
          </Link>
          <a href="#interest-form" className="hover:text-teal-600 dark:hover:text-teal-400 transition">
            Contact
          </a>
        </div>
      </div>
    </footer>
  );
}