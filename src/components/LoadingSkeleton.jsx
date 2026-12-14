export default function LoadingSkeleton() {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 space-y-12 animate-pulse">
      <div className="max-w-2xl mx-auto text-center space-y-4">
        <div className="h-6 w-48 bg-teal-100 dark:bg-teal-900/40 rounded-full mx-auto" />
        <div className="h-12 w-3/4 bg-gray-200 dark:bg-gray-800 rounded-xl mx-auto" />
        <div className="h-5 w-5/6 bg-gray-200 dark:bg-gray-800 rounded-lg mx-auto" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="bg-white dark:bg-gray-900 p-8 rounded-2xl border border-gray-100 dark:border-gray-800 space-y-4"
          >
            <div className="w-12 h-12 rounded-xl bg-teal-100 dark:bg-teal-900/40" />
            <div className="h-6 w-1/2 bg-gray-200 dark:bg-gray-800 rounded" />
            <div className="h-16 w-full bg-gray-200 dark:bg-gray-800 rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}