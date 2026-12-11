import { Suspense } from "react";
import type { Metadata } from "next";
import { WatchlistClient } from "@/components/watchlist/watchlist-client";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Player Watchlist",
  description:
    "Track your fantasy hockey roster and favorite NHL players with live tonight boxscores across every game.",
};

function WatchlistFallback() {
  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-6 px-3 sm:px-5 lg:px-6">
      <Skeleton className="h-9 w-56" />
      <Skeleton className="h-28 w-full rounded-xl" />
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}

export default function WatchlistPage() {
  return (
    <main className="pt-5">
      <Suspense fallback={<WatchlistFallback />}>
        <WatchlistClient />
      </Suspense>
    </main>
  );
}
