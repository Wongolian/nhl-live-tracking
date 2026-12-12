import { NextRequest, NextResponse } from "next/server";
import {
  fetchNhlPlayoffSeriesSchedule,
  isValidPlayoffYear,
  isValidSeriesLetter,
  NhlApiError,
} from "@/lib/nhl";
import { getDefaultPlayoffYear } from "@/lib/schedule-strength";

export async function GET(request: NextRequest) {
  const yearParam =
    request.nextUrl.searchParams.get("year") ?? String(getDefaultPlayoffYear());
  const letter = request.nextUrl.searchParams.get("letter") ?? "";
  const year = Number.parseInt(yearParam, 10);

  if (!isValidPlayoffYear(year)) {
    return NextResponse.json(
      { error: "Invalid playoff year." },
      { status: 400 }
    );
  }
  if (!isValidSeriesLetter(letter)) {
    return NextResponse.json(
      { error: "Invalid playoff series letter (A–O)." },
      { status: 400 }
    );
  }

  try {
    const data = await fetchNhlPlayoffSeriesSchedule(year, letter);
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600",
      },
    });
  } catch (err) {
    if (err instanceof NhlApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Error in /api/playoffs/series:", err);
    return NextResponse.json(
      { error: "Failed to load playoff series schedule." },
      { status: 500 }
    );
  }
}
