import { Suspense } from "react";
import NavbarTop from "./components/common/NavbarTop";
import ScoreboardServer from "./components/games/ScoreboardServer";

function ScoreboardFallback() {
  return (
    <div className="w-full px-3 sm:px-5">
      <div className="mb-2.5 text-xs text-neutral-500 dark:text-neutral-400">
        Loading live NHL scoreboard…
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {Array.from({ length: 8 }).map((_, idx) => (
          <div
            key={idx}
            className="h-44 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white/70 dark:bg-neutral-900/70 animate-pulse"
          />
        ))}
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <div className="min-h-screen bg-neutral-100 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 pb-8 transition-colors">
      <NavbarTop />
      <main className="pt-3.5">
        <Suspense fallback={<ScoreboardFallback />}>
          <ScoreboardServer />
        </Suspense>
      </main>
    </div>
  );
}