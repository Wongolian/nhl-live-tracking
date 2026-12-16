import { Suspense, ViewTransition } from "react";
import type { Metadata } from "next";
import { TeamsDirectoryClient } from "@/components/teams/teams-directory-client";
import { Skeleton } from "@/components/ui/skeleton";
import { DirectionalTransition } from "@/components/ui/view-transition-wrappers";
import { fetchNhlStandings } from "@/lib/nhl";

export const metadata: Metadata = {
  title: "Teams",
  description:
    "Browse all 32 NHL teams by division with live records, streaks, rosters, schedules, and stats.",
};

function TeamsFallback() {
  return (
    <div className="mx-auto w-full max-w-360 space-y-6 px-3 sm:px-5 lg:px-6">
      <div className="space-y-2">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, idx) => (
          <Skeleton key={idx} className="h-24 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}

async function TeamsLoader() {
  const data = await fetchNhlStandings(null).catch(() => ({ standings: [] }));
  return <TeamsDirectoryClient standings={data.standings ?? []} />;
}

export default function TeamsPage() {
  return (
    <DirectionalTransition>
      <main className="pt-6">
        <Suspense
          fallback={
            <ViewTransition exit="slide-down">
              <TeamsFallback />
            </ViewTransition>
          }
        >
          <ViewTransition enter="slide-up" default="none">
            <TeamsLoader />
          </ViewTransition>
        </Suspense>
      </main>
    </DirectionalTransition>
  );
}
