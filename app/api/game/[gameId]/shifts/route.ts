import { NextRequest, NextResponse } from "next/server";
import { GAME_ID_REGEX } from "@/lib/cacheKeys";
import {
  fetchNhlShiftCharts,
  LIVE_CACHE_CONTROL,
  NhlApiError,
} from "@/lib/nhl";

export async function GET(
  _request: NextRequest,
  context: RouteContext<"/api/game/[gameId]/shifts">
) {
  const { gameId } = await context.params;
  if (!GAME_ID_REGEX.test(gameId)) {
    return NextResponse.json({ error: "Invalid gameId." }, { status: 400 });
  }

  try {
    const data = await fetchNhlShiftCharts(gameId);
    return NextResponse.json(data, {
      headers: { "Cache-Control": LIVE_CACHE_CONTROL },
    });
  } catch (err) {
    const status = err instanceof NhlApiError ? err.status : 502;
    const message =
      err instanceof Error ? err.message : "Failed to fetch shift charts";
    return NextResponse.json({ error: message }, { status });
  }
}
