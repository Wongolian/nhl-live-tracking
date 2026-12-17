"use client";
import Link from "next/link";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main role="alert" className="interruption">
      <strong>RINKSIDE</strong>
      <h1>Unable to load this page</h1>
      <p>Try again or check today’s scores.</p>
      <button onClick={reset}>Retry</button>
      <Link href="/">Back to scores →</Link>
    </main>
  );
}
