import Link from "next/link";

/** Branded 404 that sends the visitor back to the phone. */
export default function NotFound() {
  return (
    <main className="status-page">
      <h1 className="section-title">That page does not exist</h1>
      <p className="section-lead">The address may be mistyped, or the page has moved.</p>
      <Link className="btn btn-primary" href="/">
        Go to the phone
      </Link>
    </main>
  );
}
