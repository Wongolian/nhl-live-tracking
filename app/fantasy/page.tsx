import { Suspense } from "react";
import type { Metadata } from "next";
import { EspnLeagueHub } from "@/components/fantasy/espn-league-hub";
import { FantasyTabsShell } from "@/components/fantasy/fantasy-tabs-shell";
import { WatchlistClient } from "@/components/watchlist/watchlist-client";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Fantasy Hockey",
  description:
    "Track your fantasy hockey roster with customizable league categories and live tonight boxscores, plus ESPN Fantasy league sync groundwork.",
};

function FantasyFallback() {
  return (
    <div className="mx-auto w-full max-w-360 space-y-6 px-3 sm:px-5 lg:px-6">
      <Skeleton className="h-9 w-56" />
      <Skeleton className="h-28 w-full rounded-xl" />
      <Skeleton className="h-64 w-full rounded-xl" />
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
          espnContent={<EspnLeagueHub />}
        />
      </div>
    </main>
  );
}
