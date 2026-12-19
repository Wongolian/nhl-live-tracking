import { Suspense } from "react";
import type { Metadata } from "next";
import { SWRConfig } from "swr";
import { StandingsClient } from "@/components/standings/standings-client";
import { Skeleton } from "@/components/ui/skeleton";
import { TableSkeleton } from "@/components/ui/loading-skeletons";
import { standingsKey } from "@/lib/cacheKeys";
import { fetchNhlStandings } from "@/lib/nhl";

export const metadata: Metadata = {
  title: "Standings",
  description:
    "Live NHL standings by Wild Card, Division, Conference, and League with playoff cutlines and historical date lookup.",
};

function StandingsFallback() {
  return (
    <div className="mx-auto w-full max-w-360 space-y-5 px-3 sm:px-5 lg:px-6">
      <div className="flex items-end justify-between">
        <div className="space-y-2">
          <Skeleton className="h-7 w-44" />
          <Skeleton className="h-4 w-56" />
        </div>
        <Skeleton className="h-8 w-28" />
      </div>
      <Skeleton className="h-9 w-80" />
      <TableSkeleton label="Loading standings" rows={8} />
      <TableSkeleton rows={8} />
    </div>
  );
}

async function StandingsLoader() {
  const initialData = await fetchNhlStandings(null);

  return (
    <SWRConfig value={{ fallback: { [standingsKey(null)]: initialData } }}>
      <StandingsClient />
    </SWRConfig>
  );
}

export default function StandingsPage() {
  return (
    <main className="pt-6">
      <Suspense fallback={<StandingsFallback />}>
        <StandingsLoader />
      </Suspense>
    </main>
  );
}
