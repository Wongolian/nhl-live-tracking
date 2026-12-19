"use client";

import { useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { TableSkeleton } from "@/components/ui/loading-skeletons";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const EspnLeagueHub = dynamic(
  () => import("./espn-league-hub").then((m) => m.EspnLeagueHub),
  {
    ssr: false,
    loading: () => <TableSkeleton label="Loading fantasy league" />,
  },
);

export function FantasyTabsShell({
  watchlistContent,
}: {
  watchlistContent: ReactNode;
}) {
  const [activeTab, setActiveTab] = useState<"watchlist" | "espn-sync">(
    "watchlist",
  );

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.location.hash.startsWith("#espnSync=")
    ) {
      void Promise.resolve().then(() => {
        setActiveTab("espn-sync");
      });
    }
  }, []);

  return (
    <div className="studio fantasy-page">
      <div className="section-top">
        <h1>Fantasy hockey</h1>
        <a href="/widget?mode=fantasy">Open widget ↗</a>
      </div>
      <Tabs
        value={activeTab}
        onValueChange={(v) =>
          setActiveTab(v === "espn-sync" ? "espn-sync" : "watchlist")
        }
      >
        <TabsList>
          <TabsTrigger value="watchlist">My lineup</TabsTrigger>
          <TabsTrigger value="espn-sync">ESPN League</TabsTrigger>
        </TabsList>
        <TabsContent value="watchlist">{watchlistContent}</TabsContent>
        <TabsContent value="espn-sync">
          <EspnLeagueHub />
        </TabsContent>
      </Tabs>
    </div>
  );
}
