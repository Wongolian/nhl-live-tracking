import { Suspense } from "react";
import type { Metadata } from "next";
import { EspnLeagueHub } from "@/components/fantasy/espn-league-hub";
import { WatchlistClient } from "@/components/watchlist/watchlist-client";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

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
        <Tabs defaultValue="watchlist" className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <TabsList>
              <TabsTrigger value="watchlist">My Roster & Watchlist</TabsTrigger>
              <TabsTrigger value="espn-sync">ESPN League Sync</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="watchlist" className="mt-0">
            <Suspense fallback={<FantasyFallback />}>
              <WatchlistClient embedded />
            </Suspense>
          </TabsContent>

          <TabsContent value="espn-sync" className="mt-0">
            <EspnLeagueHub />
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}
