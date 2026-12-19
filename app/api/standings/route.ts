import { NextRequest, NextResponse } from "next/server";
import { isCalendarDate, isHistoricalDay } from "@/lib/cacheKeys";
import {
  COMPLETED_CACHE_CONTROL,
  fetchNhlStandings,
  NhlApiError,
} from "@/lib/nhl";

export async function GET(request: NextRequest) {
  const date = request.nextUrl.searchParams.get("date");

  if (date && !isCalendarDate(date)) {
    return NextResponse.json(
      { error: "Invalid date format. Expected YYYY-MM-DD." },
      { status: 400 }
    );
  }

  try {
    const data = await fetchNhlStandings(date);
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": date && isHistoricalDay(date)
          ? COMPLETED_CACHE_CONTROL
          : "public, s-maxage=120, stale-while-revalidate=300",
      },
    });
  } catch (err) {
    console.error("Error fetching standings:", err);
    const status = err instanceof NhlApiError ? err.status : 502;
    const message =
      err instanceof Error ? err.message : "Upstream standings request failed";
    return NextResponse.json({ error: message }, { status });
  }
}
