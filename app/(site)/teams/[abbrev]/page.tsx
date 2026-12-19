import { Suspense, ViewTransition } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TeamHubClient } from "@/components/teams/team-hub-client";
import { Skeleton } from "@/components/ui/skeleton";
import { ProfileSkeleton, TableSkeleton } from "@/components/ui/loading-skeletons";
import { DirectionalTransition } from "@/components/ui/view-transition-wrappers";
import { fetchEspnInjuriesByTeam } from "@/lib/espn/nhl";
import {
  fetchNhlClubRoster,
  fetchNhlClubSchedule,
  fetchNhlClubStats,
  fetchNhlClubStatsSeasons,
  fetchNhlStandings,
} from "@/lib/nhl";
import { getTeamByAbbrev } from "@/lib/teams";

interface TeamHubRouteProps {
  params: Promise<{ abbrev: string }>;
}

export async function generateMetadata({
  params,
}: TeamHubRouteProps): Promise<Metadata> {
  const { abbrev } = await params;
  const team = getTeamByAbbrev(abbrev);
  if (!team) return { title: "Team Not Found" };
  return {
    title: team.fullName,
    description: `${team.fullName} live standings, skater and goalie stats, current roster, and season schedule.`,
  };
}

function TeamHubFallback() {
  return (
    <div className="mx-auto w-full max-w-360 space-y-6 px-3 sm:px-5 lg:px-6">
      <Skeleton className="h-8 w-28" />
      <ProfileSkeleton />
      <Skeleton className="h-9 w-64" />
      <TableSkeleton label="Loading team statistics" />
    </div>
  );
}

async function TeamHubLoader({ params }: TeamHubRouteProps) {
  const { abbrev } = await params;
  const team = getTeamByAbbrev(abbrev);
  if (!team) {
    notFound();
  }

  const injuries = fetchEspnInjuriesByTeam().then(rows => rows[team.abbrev] ?? []).catch(() => []);
  const availableSeasons = fetchNhlClubStatsSeasons(team.abbrev).catch(() => []);
  const [
    standingsRes,
    clubStats,
    roster,
    schedule,
  ] = await Promise.all([
    fetchNhlStandings(null).catch(() => null),
    fetchNhlClubStats(team.abbrev).catch(() => null),
    fetchNhlClubRoster(team.abbrev).catch(() => null),
    fetchNhlClubSchedule(team.abbrev).catch(() => null),
  ]);

  const allStandings = standingsRes?.standings ?? [];
  const standing =
    allStandings.find(
      (s) => s.teamAbbrev.default?.toUpperCase() === team.abbrev,
    ) ?? null;

  return (
    <TeamHubClient
      team={team}
      standing={standing}
      allStandings={allStandings}
      injuries={injuries}
      clubStats={clubStats}
      roster={roster}
      schedule={schedule}
      availableSeasons={availableSeasons}
    />
  );
}

export default function TeamHubPage({ params }: TeamHubRouteProps) {
  return (
    <DirectionalTransition>
      <main className="pt-5">
        <Suspense
          fallback={
            <ViewTransition exit="slide-down">
              <TeamHubFallback />
            </ViewTransition>
          }
        >
          <ViewTransition enter="slide-up" default="none">
            <TeamHubLoader params={params} />
          </ViewTransition>
        </Suspense>
      </main>
    </DirectionalTransition>
  );
}
