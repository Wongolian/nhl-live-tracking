import Link from "next/link";
export default function NotFound() {
  return (
    <main className="interruption">
      <strong>RINKSIDE / 404</strong>
      <h1>Page unavailable</h1>
      <p>This game or page could not be found.</p>
      <Link href="/">Back to scores →</Link>
    </main>
  );
}
