import { NextRequest, NextResponse } from "next/server";
import { GAME_ID_REGEX } from "@/lib/cacheKeys";
import { isGameFinished } from "@/lib/gameStatus";
import {
  COMPLETED_CACHE_CONTROL,
  fetchNhlGameStory,
  LIVE_CACHE_CONTROL,
  NhlApiError,
} from "@/lib/nhl";

export async function GET(
  _request: NextRequest,
  context: RouteContext<"/api/game/[gameId]/story">
) {
  const { gameId } = await context.params;

  if (!GAME_ID_REGEX.test(gameId)) {
    return NextResponse.json(
      { error: "Invalid gameId. Expected a 10-digit NHL game ID." },
      { status: 400 }
    );
  }

  try {
    const data = await fetchNhlGameStory(gameId);
    if (!data) {
      return NextResponse.json(
        { error: "Game story not found." },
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
    console.error("Error fetching WSC game story:", err);
    const status = err instanceof NhlApiError ? err.status : 502;
    const message =
      err instanceof Error ? err.message : "Upstream game story request failed";
    return NextResponse.json({ error: message }, { status });
  }
}
