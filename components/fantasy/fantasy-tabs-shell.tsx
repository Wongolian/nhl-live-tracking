"use client";

import { useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const EspnLeagueHub = dynamic(
  () => import("./espn-league-hub").then((m) => m.EspnLeagueHub),
  {
    ssr: false,
    loading: () => <Skeleton className="h-96 w-full rounded-xl" />,
  }
);

export function FantasyTabsShell({
  watchlistContent,
}: {
  watchlistContent: ReactNode;
}) {
  const [activeTab, setActiveTab] = useState<"watchlist" | "espn-sync">(
    "watchlist"
  );
  const [hasOpenedEspn, setHasOpenedEspn] = useState(false);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.location.hash.startsWith("#espnSync=")
    ) {
      void Promise.resolve().then(() => {
        setActiveTab("espn-sync");
        setHasOpenedEspn(true);
      });
    }
  }, []);

  return (
    <Tabs
      value={activeTab}
      onValueChange={(v) => {
        if (v === "espn-sync") {
          setActiveTab("espn-sync");
          setHasOpenedEspn(true);
        } else {
          setActiveTab("watchlist");
        }
      }}
      className="space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabsList>
          <TabsTrigger value="watchlist">My Roster &amp; Watchlist</TabsTrigger>
          <TabsTrigger value="espn-sync">ESPN League Sync</TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="watchlist" className="mt-0">
        {watchlistContent}
      </TabsContent>

      <TabsContent value="espn-sync" className="mt-0">
        {hasOpenedEspn ? <EspnLeagueHub /> : null}
      </TabsContent>
    </Tabs>
  );
}
