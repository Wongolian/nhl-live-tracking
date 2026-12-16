import { Suspense, ViewTransition } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TeamHubClient } from "@/components/teams/team-hub-client";
import { Skeleton } from "@/components/ui/skeleton";
import { DirectionalTransition } from "@/components/ui/view-transition-wrappers";
import { fetchEspnInjuriesByTeam } from "@/lib/espn/nhl";
import {
  fetchEdgeTeamDetail,
  fetchNhlClubRoster,
  fetchNhlClubSchedule,
  fetchNhlClubStats,
  fetchNhlClubStatsSeasons,
  fetchNhlStandings,
  fetchTeamLeagueAnalytics,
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
      <Skeleton className="h-44 w-full rounded-2xl" />
      <Skeleton className="h-9 w-64" />
      <Skeleton className="h-96 w-full rounded-xl" />
    </div>
  );
}

async function TeamHubLoader({ params }: TeamHubRouteProps) {
  const { abbrev } = await params;
  const team = getTeamByAbbrev(abbrev);
  if (!team) {
    notFound();
  }

  const [
    standingsRes,
    clubStats,
    roster,
    schedule,
    teamEdge,
    injuriesByTeam,
    availableSeasons,
    teamAnalytics,
  ] = await Promise.all([
    fetchNhlStandings(null).catch(() => null),
    fetchNhlClubStats(team.abbrev).catch(() => null),
    fetchNhlClubRoster(team.abbrev).catch(() => null),
    fetchNhlClubSchedule(team.abbrev).catch(() => null),
    fetchEdgeTeamDetail(team.id).catch(() => null),
    fetchEspnInjuriesByTeam().catch(() => ({} as Record<string, never[]>)),
    fetchNhlClubStatsSeasons(team.abbrev).catch(() => []),
    fetchTeamLeagueAnalytics(team.id).catch(() => null),
  ]);

  const allStandings = standingsRes?.standings ?? [];
  const standing =
    allStandings.find(
      (s) => s.teamAbbrev.default?.toUpperCase() === team.abbrev
    ) ?? null;

  return (
    <TeamHubClient
      team={team}
      standing={standing}
      allStandings={allStandings}
      teamEdge={teamEdge}
      injuries={injuriesByTeam[team.abbrev] ?? []}
      clubStats={clubStats}
      roster={roster}
      schedule={schedule}
      availableSeasons={availableSeasons}
      teamAnalytics={teamAnalytics}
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
