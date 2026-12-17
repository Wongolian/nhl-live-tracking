import { NextRequest, NextResponse } from "next/server";
import { PLAYER_ID_REGEX } from "@/lib/cacheKeys";
import {
  COMPLETED_CACHE_CONTROL,
  fetchGoalieEdgeDeep,
  fetchEdgeSkaterDetail,
  fetchEdgeGoalieDetail,
  fetchSkaterEdgeDeep,
  NhlApiError,
} from "@/lib/nhl";

export async function GET(
  request: NextRequest,
  context: RouteContext<"/api/player/[playerId]/edge-deep">,
) {
  const { playerId } = await context.params;

  if (!PLAYER_ID_REGEX.test(playerId)) {
    return NextResponse.json({ error: "Invalid playerId." }, { status: 400 });
  }

  const position =
    request.nextUrl.searchParams.get("position") === "goalie"
      ? "goalie"
      : "skater";

  try {
    const [data, skaterEdge, goalieEdge] = await Promise.all([
      (position === "goalie"
        ? fetchGoalieEdgeDeep(playerId)
        : fetchSkaterEdgeDeep(playerId)
      ).catch(() => null),
      position === "skater"
        ? fetchEdgeSkaterDetail(playerId).catch(() => null)
        : null,
      position === "goalie"
        ? fetchEdgeGoalieDetail(playerId).catch(() => null)
        : null,
    ]);
    if (!data && !skaterEdge && !goalieEdge)
      return NextResponse.json(
        { error: "Tracking unavailable" },
        { status: 503 },
      );
    return NextResponse.json(
      { position, data, skaterEdge, goalieEdge },
      { headers: { "Cache-Control": COMPLETED_CACHE_CONTROL } },
    );
  } catch (err) {
    console.error("Error fetching deep EDGE player data:", err);
    const status = err instanceof NhlApiError ? err.status : 502;
    const message =
      err instanceof Error ? err.message : "Failed to fetch deep EDGE data";
    return NextResponse.json({ error: message }, { status });
  }
}
