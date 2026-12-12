import { NextRequest, NextResponse } from "next/server";
import { PLAYER_ID_REGEX } from "@/lib/cacheKeys";
import {
  COMPLETED_CACHE_CONTROL,
  fetchGoalieEdgeDeep,
  fetchSkaterEdgeDeep,
  NhlApiError,
} from "@/lib/nhl";

export async function GET(
  request: NextRequest,
  context: RouteContext<"/api/player/[playerId]/edge-deep">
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
    const data =
      position === "goalie"
        ? await fetchGoalieEdgeDeep(playerId)
        : await fetchSkaterEdgeDeep(playerId);

    return NextResponse.json(
      { position, data },
      { headers: { "Cache-Control": COMPLETED_CACHE_CONTROL } }
    );
  } catch (err) {
    console.error("Error fetching deep EDGE player data:", err);
    const status = err instanceof NhlApiError ? err.status : 502;
    const message =
      err instanceof Error ? err.message : "Failed to fetch deep EDGE data";
    return NextResponse.json({ error: message }, { status });
  }
}
