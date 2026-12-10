"use client";

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/** Provides a recoverable boundary for unexpected dashboard rendering errors. */
export default function ErrorPage({ error, reset }: ErrorPageProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <section aria-labelledby="error-title" className="max-w-lg rounded-xl border border-line bg-white p-6 text-center">
        <h1 className="text-lg font-semibold text-ink" id="error-title">The dashboard could not be displayed</h1>
        <p className="mt-2 text-sm text-muted">
          {error.digest ? `Reference: ${error.digest}` : "An unexpected error occurred. Please try again."}
        </p>
        <button
          aria-label="Try rendering the dashboard again"
          className="mt-5 rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          onClick={reset}
          type="button"
        >
          Try again
        </button>
      </section>
    </main>
  );
}
