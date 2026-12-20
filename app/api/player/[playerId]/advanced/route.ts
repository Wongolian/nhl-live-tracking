import { NextRequest, NextResponse } from "next/server";
import { PLAYER_ID_REGEX } from "@/lib/cacheKeys";
import {
  fetchNhlPlayerHeader,
  fetchPlayerAdvancedStats,
  LIVE_CACHE_CONTROL,
  NhlApiError,
} from "@/lib/nhl";

export async function GET(
  request: NextRequest,
  context: RouteContext<"/api/player/[playerId]/advanced">,
) {
  const { playerId } = await context.params;
  if (!PLAYER_ID_REGEX.test(playerId)) {
    return NextResponse.json({ error: "Invalid playerId." }, { status: 400 });
  }

  const rawGameType = request.nextUrl.searchParams.get("gameType");
  const gameType: 2 | 3 = rawGameType === "3" ? 3 : 2;
  const requested = request.nextUrl.searchParams.get("section");
  const section =
    requested === "standard" || requested === "analytics" ? requested : "all";
  const roleParam = request.nextUrl.searchParams.get("role");

  try {
    if (
      (roleParam !== null && !["G", "S"].includes(roleParam)) ||
      (requested !== null &&
        !["all", "standard", "analytics"].includes(requested)) ||
      (rawGameType !== null && !["2", "3"].includes(rawGameType))
    ) {
      return NextResponse.json(
        { error: "Invalid report options." },
        { status: 400 },
      );
    }
    let isGoalie = roleParam === "G";
    if (!roleParam) {
      const landing = await fetchNhlPlayerHeader(playerId);
      isGoalie = landing?.position === "G";
    }

    const data = await fetchPlayerAdvancedStats(
      playerId,
      isGoalie,
      gameType,
      section,
    );
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": data.unavailable?.length
          ? "no-store"
          : data.skaterSeasons.length || data.goalieSeasons.length
            ? "public, max-age=60, stale-while-revalidate=60, stale-if-error=600"
            : LIVE_CACHE_CONTROL,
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
