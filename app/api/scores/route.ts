import { NextRequest, NextResponse } from "next/server";
import { DATE_REGEX } from "../../lib/cacheKeys";
import {
  areAllScoreboardGamesFinished,
  COMPLETED_CACHE_CONTROL,
  fetchNhlScores,
  LIVE_CACHE_CONTROL,
  NhlApiError,
} from "../../lib/nhl";

export async function GET(request: NextRequest) {
  const date = request.nextUrl.searchParams.get("date");

  if (date && !DATE_REGEX.test(date)) {
    return NextResponse.json(
      { error: "Invalid date format. Expected YYYY-MM-DD." },
      { status: 400 }
    );
  }

  try {
    const data = await fetchNhlScores(date);
    const cacheControl =
      date && areAllScoreboardGamesFinished(data)
        ? COMPLETED_CACHE_CONTROL
        : LIVE_CACHE_CONTROL;

    return NextResponse.json(data, {
      headers: {
        "Cache-Control": cacheControl,
      },
    });
  } catch (err) {
    console.error("Error proxying NHL scores:", err);
    const status = err instanceof NhlApiError ? err.status : 502;
    const message =
      err instanceof Error ? err.message : "Upstream NHL score request failed";
    return NextResponse.json({ error: message }, { status });
  }
}
