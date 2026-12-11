import { Suspense } from "react";
import type { Metadata } from "next";
import { PlayerCompareClient } from "@/components/compare/player-compare-client";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Player Comparison",
  description:
    "Compare any two NHL skaters or goaltenders side-by-side across season stats, career pace, 5v5 Corsi/Fenwick, per-60 rates, and NHL EDGE tracking.",
};

function CompareFallback() {
  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-6 px-3 sm:px-5 lg:px-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Skeleton className="h-36 w-full rounded-xl" />
        <Skeleton className="h-36 w-full rounded-xl" />
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Skeleton className="h-96 w-full rounded-xl" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    </div>
  );
}

export default function ComparePage() {
  return (
    <main className="pt-5">
      <Suspense fallback={<CompareFallback />}>
        <PlayerCompareClient />
      </Suspense>
    </main>
  );
}
