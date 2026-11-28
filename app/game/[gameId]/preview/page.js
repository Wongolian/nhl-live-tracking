import { Suspense } from "react";
import NavbarTop from "../../../components/common/NavbarTop";
import GamePreviewPage from "./GamePreviewPage";

function PreviewFallback() {
  return (
    <div className="mx-auto max-w-6xl px-3 sm:px-5 py-6 space-y-4">
      <div className="h-32 rounded-2xl border border-neutral-200/80 dark:border-neutral-800 bg-white/70 dark:bg-neutral-900/70 animate-pulse" />
      <div className="grid grid-cols-1 lg:grid-cols-[1.65fr_1fr] gap-4">
        <div className="h-96 rounded-2xl border border-neutral-200/80 dark:border-neutral-800 bg-white/70 dark:bg-neutral-900/70 animate-pulse" />
        <div className="h-96 rounded-2xl border border-neutral-200/80 dark:border-neutral-800 bg-white/70 dark:bg-neutral-900/70 animate-pulse" />
      </div>
    </div>
  );
}

export default async function Page({ params }) {
  const { gameId } = await params;

  return (
    <div className="min-h-screen bg-neutral-100 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 pb-10 transition-colors">
      <NavbarTop />
      <main className="pt-3">
        <Suspense fallback={<PreviewFallback />}>
          <GamePreviewPage gameId={gameId} />
        </Suspense>
      </main>
    </div>
  );
}