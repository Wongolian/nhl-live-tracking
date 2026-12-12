"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function FantasyTabsShell({
  watchlistContent,
  espnContent,
}: {
  watchlistContent: ReactNode;
  espnContent: ReactNode;
}) {
  const [activeTab, setActiveTab] = useState<"watchlist" | "espn-sync">(
    "watchlist"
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
    <Tabs
      value={activeTab}
      onValueChange={(v) =>
        setActiveTab(v === "espn-sync" ? "espn-sync" : "watchlist")
      }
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
        {espnContent}
      </TabsContent>
    </Tabs>
  );
}
