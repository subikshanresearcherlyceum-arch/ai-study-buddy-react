import React from "react";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || "An unexpected interface error occurred.",
    };
  }

  componentDidCatch(error, info) {
    console.error("UI ErrorBoundary caught:", error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: "" });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[60vh] flex items-center justify-center px-4 py-12">
          <div className="max-w-md w-full bg-white dark:bg-gray-900 rounded-2xl p-6 sm:p-8 border border-red-200 dark:border-red-900/60 shadow-sm text-center space-y-4">
            <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300">
              Something went wrong
            </span>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">
              We hit an unexpected display error
            </h2>
            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 break-words">
              {this.state.errorMessage}
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={this.handleReset}
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-semibold"
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={() => window.location.assign("/")}
                className="px-4 py-2 rounded-xl border border-gray-300 dark:border-gray-700 text-xs sm:text-sm font-semibold text-gray-700 dark:text-gray-200"
              >
                Go Home
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}