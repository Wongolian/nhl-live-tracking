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
  context: RouteContext<"/api/teams/[abbrev]/archive">
) {
  const { abbrev } = await context.params;
  const code = abbrev.toUpperCase();

  if (!TEAM_ABBREV_REGEX.test(code)) {
    return NextResponse.json(
      { error: "Invalid team abbreviation." },
      { status: 400 }
    );
  }

  const season = request.nextUrl.searchParams.get("season") ?? "";
  if (!SEASON_ID_REGEX.test(season)) {
    return NextResponse.json(
      { error: "Invalid season parameter. Expected YYYYYYYY." },
      { status: 400 }
    );
  }

  const rawGameType = request.nextUrl.searchParams.get("gameType");
  const gameType: 2 | 3 = rawGameType === "3" ? 3 : 2;

  try {
    const [clubStats, roster] = await Promise.all([
      fetchNhlClubStatsBySeason(code, season, gameType).catch(() => null),
      fetchNhlClubRosterBySeason(code, season).catch(() => null),
    ]);

    return NextResponse.json(
      { season, gameType, clubStats, roster },
      { headers: { "Cache-Control": COMPLETED_CACHE_CONTROL } }
    );
  } catch (err) {
    console.error("Error fetching team archive:", err);
    const status = err instanceof NhlApiError ? err.status : 502;
    const message =
      err instanceof Error ? err.message : "Failed to fetch team archive";
    return NextResponse.json({ error: message }, { status });
  }
}
