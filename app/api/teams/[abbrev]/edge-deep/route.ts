import { NextRequest, NextResponse } from "next/server";
import { TEAM_ABBREV_REGEX } from "@/lib/cacheKeys";
import {
  fetchTeamEdgeDeep,
  fetchTeamLeagueAnalytics,
  fetchEdgeTeamDetail,
  NhlApiError,
} from "@/lib/nhl";
import { getTeamByAbbrev } from "@/lib/teams";

export async function GET(
  _request: NextRequest,
  context: RouteContext<"/api/teams/[abbrev]/edge-deep">,
) {
  const { abbrev } = await context.params;
  const code = abbrev.toUpperCase();

  if (!TEAM_ABBREV_REGEX.test(code)) {
    return NextResponse.json(
      { error: "Invalid team abbreviation." },
      { status: 400 },
    );
  }

  const team = getTeamByAbbrev(code);
  if (!team) {
    return NextResponse.json({ error: "Team not found." }, { status: 404 });
  }

  try {
    const [deep, teamEdge, teamAnalytics] = await Promise.all([
      fetchTeamEdgeDeep(team.id).catch(() => null),
      fetchEdgeTeamDetail(team.id).catch(() => null),
      fetchTeamLeagueAnalytics(team.id).catch(() => null),
    ]);
    if (!Object.values(deep ?? {}).some(Boolean) && !teamEdge && !teamAnalytics)
      return NextResponse.json(
        { error: "Tracking unavailable" },
        { status: 503 },
      );
    const data = { ...deep, teamEdge, teamAnalytics };
    return NextResponse.json(data, {
      headers: { "Cache-Control": deep && Object.values(deep).every(Boolean) && teamEdge && teamAnalytics ? "public, s-maxage=120" : "no-store" },
    });
  } catch (err) {
    console.error("Error fetching deep EDGE team data:", err);
    const status = err instanceof NhlApiError ? err.status : 502;
    const message =
      err instanceof Error ? err.message : "Failed to fetch team EDGE data";
    return NextResponse.json({ error: message }, { status });
  }
}
