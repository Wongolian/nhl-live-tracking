import { Suspense } from "react";
import type { Metadata } from "next";
import { FantasyTabsShell } from "@/components/fantasy/fantasy-tabs-shell";
import { WatchlistClient } from "@/components/watchlist/watchlist-client";
import { Skeleton } from "@/components/ui/skeleton";
import { ListSkeleton, TableSkeleton } from "@/components/ui/loading-skeletons";

export const metadata: Metadata = {
  title: "Fantasy Hockey",
  description:
    "Track your fantasy hockey roster with customizable league categories and live tonight boxscores, plus ESPN Fantasy league sync groundwork.",
};

function FantasyFallback() {
  return (
    <div className="mx-auto w-full max-w-360 space-y-6 px-3 sm:px-5 lg:px-6">
      <Skeleton className="h-9 w-56" />
      <ListSkeleton label="Loading fantasy lineup" rows={2} />
      <TableSkeleton rows={5} />
    </div>
  );
}

export default function FantasyPage() {
  return (
    <main className="pt-5">
      <div className="mx-auto w-full max-w-360 px-3 sm:px-5 lg:px-6">
        <FantasyTabsShell
          watchlistContent={
            <Suspense fallback={<FantasyFallback />}>
              <WatchlistClient embedded />
            </Suspense>
          }
        />
      </div>
    </main>
  );
}
