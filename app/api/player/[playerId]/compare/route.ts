import { playerFeedRetrySeconds } from "@/lib/nhl/player-feed";
import { NextResponse } from "next/server";
import { PLAYER_ID_REGEX } from "@/lib/cacheKeys";
import {
  fetchEdgeGoalieDetail,
  fetchEdgeSkaterDetail,
  fetchNhlPlayerLanding,
  fetchPlayerAdvancedStats,
  NhlApiError,
} from "@/lib/nhl";

interface RouteContext {
  params: Promise<{ playerId: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  const { playerId } = await context.params;
  if (!PLAYER_ID_REGEX.test(playerId)) {
    return NextResponse.json(
      { error: "Invalid NHL player ID." },
      { status: 400 }
    );
  }

  try {
    const player = await fetchNhlPlayerLanding(playerId, "compare");
    if (!player) {
      return NextResponse.json({ error: "Player not found." }, { status: 404 });
    }

    const isGoalie = player.position === "G";
    const [advancedStats, skaterEdge, goalieEdge] = await Promise.all([
      fetchPlayerAdvancedStats(playerId, isGoalie, 2, "compare").catch(() => null),
      !isGoalie && player.hasEdgeStats !== false
        ? fetchEdgeSkaterDetail(playerId).catch(() => null)
        : Promise.resolve(null),
      isGoalie && player.hasEdgeStats !== false
        ? fetchEdgeGoalieDetail(playerId).catch(() => null)
        : Promise.resolve(null),
    ]);

    const partial = !advancedStats || Boolean(advancedStats.unavailable?.length) ||
      (player.hasEdgeStats === true && !skaterEdge && !goalieEdge);
    return NextResponse.json(
      {
        partial,
        player,
        advancedStats,
        skaterEdge,
        goalieEdge,
      },
      {
        headers: {
          "Cache-Control": partial ? "no-store" : "public, s-maxage=300, stale-while-revalidate=900",
        },
      }
    );
  } catch (err) {
    const retryAfter = playerFeedRetrySeconds();
    if (retryAfter) {
      return NextResponse.json(
        { error: "NHL player data is temporarily rate limited." },
        { status: 429, headers: { "Retry-After": String(retryAfter), "Cache-Control": "no-store" } },
      );
    }
    if (err instanceof NhlApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error(`Error in /api/player/${playerId}/compare:`, err);
    return NextResponse.json(
      { error: "Failed to load player comparison profile." },
      { status: 502 }
    );
  }
}
