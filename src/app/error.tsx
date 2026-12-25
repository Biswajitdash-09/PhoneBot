"use client";

/** Shown when a page fails to render, with a way to try again without reloading. */
export default function Error({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <main className="status-page">
      <h1 className="section-title">PhoneBot hit a problem</h1>
      <p className="section-lead">The page could not be shown. Try again in a moment.</p>
      <button type="button" className="btn btn-primary" onClick={() => retry()}>
        Try again
      </button>
    </main>
  );
}
