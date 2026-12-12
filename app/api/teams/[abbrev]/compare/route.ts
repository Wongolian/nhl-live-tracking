import { NextResponse } from "next/server";
import {
  fetchEdgeTeamDetail,
  fetchNhlClubSchedule,
  fetchNhlStandings,
} from "@/lib/nhl";
import { calculateRemainingScheduleStrength } from "@/lib/schedule-strength";
import { getTeamByAbbrev } from "@/lib/teams";

interface RouteContext {
  params: Promise<{ abbrev: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  const { abbrev } = await context.params;
  const team = getTeamByAbbrev(abbrev);
  if (!team) {
    return NextResponse.json({ error: "Unknown NHL team." }, { status: 404 });
  }

  try {
    const [standingsRes, teamEdge, schedule] = await Promise.all([
      fetchNhlStandings(null).catch(() => null),
      fetchEdgeTeamDetail(team.id).catch(() => null),
      fetchNhlClubSchedule(team.abbrev).catch(() => null),
    ]);

    const allStandings = standingsRes?.standings ?? [];
    const standing =
      allStandings.find(
        (s) => s.teamAbbrev.default?.toUpperCase() === team.abbrev
      ) ?? null;

    const remainingSchedule = calculateRemainingScheduleStrength(
      team.abbrev,
      schedule?.games ?? [],
      allStandings
    );

    return NextResponse.json(
      {
        team,
        standing,
        teamEdge,
        remainingSchedule,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900",
        },
      }
    );
  } catch (err) {
    console.error(`Error in /api/teams/${abbrev}/compare:`, err);
    return NextResponse.json(
      { error: "Failed to load team comparison data." },
      { status: 500 }
    );
  }
}
