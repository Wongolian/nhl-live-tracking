import { Suspense } from "react";
import type { Metadata } from "next";
import { EdgeHubClient } from "@/components/edge/edge-hub-client";
import { Skeleton } from "@/components/ui/skeleton";
import { ListSkeleton } from "@/components/ui/loading-skeletons";
import { fetchEdgeLeagueHub, fetchEdgeTeamTop10Hub } from "@/lib/nhl";

export const metadata: Metadata = {
  title: "NHL EDGE Leaders",
  description:
    "NHL EDGE player tracking leaderboards: fastest skaters, hardest shots, skating distance, offensive zone time, and high-danger goalie leaders.",
};

function EdgeFallback() {
  return (
    <div className="mx-auto w-full max-w-360 space-y-6 px-3 sm:px-5 lg:px-6">
      <div className="space-y-2">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-80" />
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {Array.from({ length: 4 }).map((_, idx) => (
          <ListSkeleton key={idx} />
        ))}
      </div>
    </div>
  );
}

async function EdgeLoader() {
  const [data, teamData] = await Promise.all([
    fetchEdgeLeagueHub(),
    fetchEdgeTeamTop10Hub(),
  ]);
  return <EdgeHubClient data={data} teamData={teamData} />;
}

export default function EdgePage() {
  return (
    <main className="pt-6">
      <Suspense fallback={<EdgeFallback />}>
        <EdgeLoader />
      </Suspense>
    </main>
  );
}
