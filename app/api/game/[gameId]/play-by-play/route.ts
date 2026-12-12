import { NextRequest, NextResponse } from "next/server";
import { GAME_ID_REGEX } from "@/lib/cacheKeys";
import { isGameFinished } from "@/lib/gameStatus";
import {
  COMPLETED_CACHE_CONTROL,
  fetchNhlPlayByPlay,
  LIVE_CACHE_CONTROL,
  NhlApiError,
} from "@/lib/nhl";

export async function GET(
  _request: NextRequest,
  context: RouteContext<"/api/game/[gameId]/play-by-play">
) {
  const { gameId } = await context.params;

  if (!GAME_ID_REGEX.test(gameId)) {
    return NextResponse.json(
      { error: "Invalid gameId. Expected a 10-digit NHL game ID." },
      { status: 400 }
    );
  }

  try {
    const data = await fetchNhlPlayByPlay(gameId);
    if (!data) {
      return NextResponse.json(
        { error: "Play-by-play not found." },
        { status: 404 }
      );
    }

    const cacheControl = isGameFinished(data.gameState)
      ? COMPLETED_CACHE_CONTROL
      : LIVE_CACHE_CONTROL;

    return NextResponse.json(data, {
      headers: { "Cache-Control": cacheControl },
    });
  } catch (err) {
    console.error("Error fetching play-by-play:", err);
    const status = err instanceof NhlApiError ? err.status : 502;
    const message =
      err instanceof Error
        ? err.message
        : "Upstream play-by-play request failed";
    return NextResponse.json({ error: message }, { status });
  }
}
