import { getCurrentNhlSeasonId } from "@/lib/schedule-strength";
import { NextRequest, NextResponse } from "next/server";
import { SEASON_ID_REGEX, TEAM_ABBREV_REGEX } from "@/lib/cacheKeys";
import {
  COMPLETED_CACHE_CONTROL,
  fetchNhlClubRosterBySeason,
  fetchNhlClubStatsBySeason,
  NhlApiError,
} from "@/lib/nhl";

export async function GET(
  request: NextRequest,
  context: RouteContext<"/api/teams/[abbrev]/archive">,
) {
  const { abbrev } = await context.params;
  const code = abbrev.toUpperCase();

  if (!TEAM_ABBREV_REGEX.test(code)) {
    return NextResponse.json(
      { error: "Invalid team abbreviation." },
      { status: 400 },
    );
  }

  const season = request.nextUrl.searchParams.get("season") ?? "";
  if (
    !SEASON_ID_REGEX.test(season) ||
    Number(season.slice(4)) !== Number(season.slice(0, 4)) + 1
  ) {
    return NextResponse.json(
      { error: "Invalid season parameter. Expected YYYYYYYY." },
      { status: 400 },
    );
  }

  const rawGameType = request.nextUrl.searchParams.get("gameType");
  const gameType: 2 | 3 = rawGameType === "3" ? 3 : 2;

  try {
    const [stats, squad] = await Promise.allSettled([
      fetchNhlClubStatsBySeason(code, season, gameType),
      fetchNhlClubRosterBySeason(code, season),
    ]);
    const clubStats = stats.status === "fulfilled" ? stats.value : null;
    const roster = squad.status === "fulfilled" ? squad.value : null;
    const failed = stats.status === "rejected" || squad.status === "rejected";
    const complete = Boolean(clubStats && roster);
    return NextResponse.json(
      { season, gameType, clubStats, roster, partial: !complete },
      {
        status: !clubStats && !roster ? (failed ? 502 : 404) : 200,
        headers: {
          "Cache-Control": !complete
            ? "no-store"
            : Number(season) < getCurrentNhlSeasonId()
              ? COMPLETED_CACHE_CONTROL
              : "public, s-maxage=120",
        },
      },
    );
  } catch (err) {
    console.error("Error fetching team archive:", err);
    const status = err instanceof NhlApiError ? err.status : 502;
    const message =
      err instanceof Error ? err.message : "Failed to fetch team archive";
    return NextResponse.json({ error: message }, { status });
  }
}
