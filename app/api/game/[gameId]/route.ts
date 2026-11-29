import { NextRequest, NextResponse } from "next/server";
import { GAME_ID_REGEX } from "../../../lib/cacheKeys";
import {
  COMPLETED_CACHE_CONTROL,
  fetchNhlGameDetails,
  isGameDetailsFinished,
  LIVE_CACHE_CONTROL,
  NhlApiError,
} from "../../../lib/nhl";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ gameId: string }> }
) {
  const { gameId } = await context.params;

  if (!GAME_ID_REGEX.test(gameId)) {
    return NextResponse.json(
      { error: "Invalid gameId. Expected a 10-digit NHL game ID." },
      { status: 400 }
    );
  }

  try {
    const data = await fetchNhlGameDetails(gameId);
    if (!data) {
      return NextResponse.json({ error: "Game not found." }, { status: 404 });
    }

    const cacheControl = isGameDetailsFinished(data)
      ? COMPLETED_CACHE_CONTROL
      : LIVE_CACHE_CONTROL;

    return NextResponse.json(data, {
      headers: { "Cache-Control": cacheControl },
    });
  } catch (err) {
    console.error("Error fetching game details:", err);
    const status = err instanceof NhlApiError ? err.status : 502;
    const message =
      err instanceof Error ? err.message : "Upstream game detail request failed";
    return NextResponse.json({ error: message }, { status });
  }
}
