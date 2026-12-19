import { Suspense } from "react";
import type { Metadata } from "next";
import { MultiViewClient } from "@/components/multiview/multiview-client";
import { Skeleton } from "@/components/ui/skeleton";
import { MatchSkeleton } from "@/components/ui/loading-skeletons";

export const metadata: Metadata = {
  title: "Multi-Game Command Center",
  description:
    "Monitor up to four live NHL games simultaneously with real-time scores, shot momentum, and a unified league-wide scoring ticker.",
};

function MultiViewFallback() {
  return (
    <div className="mx-auto w-full max-w-360 space-y-5 px-3 sm:px-5 lg:px-6">
      <Skeleton className="h-9 w-72" />
      <Skeleton className="h-16 w-full rounded-xl" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <MatchSkeleton label="Loading games" />
        <MatchSkeleton />
      </div>
    </div>
  );
}

export default function MultiViewPage() {
  return (
    <main className="pt-5">
      <Suspense fallback={<MultiViewFallback />}>
        <MultiViewClient />
      </Suspense>
    </main>
  );
}
