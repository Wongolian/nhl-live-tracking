import { NextRequest, NextResponse } from "next/server";
import { PLAYER_ID_REGEX } from "@/lib/cacheKeys";
import {
  fetchNhlPlayerLanding,
  fetchPlayerAdvancedStats,
  LIVE_CACHE_CONTROL,
  NhlApiError,
} from "@/lib/nhl";

export async function GET(
  request: NextRequest,
  context: RouteContext<"/api/player/[playerId]/advanced">
) {
  const { playerId } = await context.params;
  if (!PLAYER_ID_REGEX.test(playerId)) {
    return NextResponse.json({ error: "Invalid playerId." }, { status: 400 });
  }

  const rawGameType = request.nextUrl.searchParams.get("gameType");
  const gameType: 2 | 3 = rawGameType === "3" ? 3 : 2;
  const roleParam = request.nextUrl.searchParams.get("role");

  try {
    let isGoalie = roleParam === "G";
    if (!roleParam) {
      const landing = await fetchNhlPlayerLanding(playerId);
      isGoalie = landing?.position === "G";
    }

    const data = await fetchPlayerAdvancedStats(playerId, isGoalie, gameType);
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": LIVE_CACHE_CONTROL,
      },
    });
  } catch (err) {
    console.error("Error fetching advanced player stats:", err);
    const status = err instanceof NhlApiError ? err.status : 502;
    const message =
      err instanceof Error
        ? err.message
        : "Upstream advanced stats request failed";
    return NextResponse.json({ error: message }, { status });
  }
}
