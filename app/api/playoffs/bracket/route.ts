import { NextRequest, NextResponse } from "next/server";
import {
  fetchNhlPlayoffBracket,
  isValidPlayoffYear,
  NhlApiError,
} from "@/lib/nhl";
import { getDefaultPlayoffYear } from "@/lib/schedule-strength";

export async function GET(request: NextRequest) {
  const yearParam =
    request.nextUrl.searchParams.get("year") ?? String(getDefaultPlayoffYear());
  const year = Number.parseInt(yearParam, 10);

  if (!isValidPlayoffYear(year)) {
    return NextResponse.json(
      { error: "Invalid playoff year (expected 2015–2030)." },
      { status: 400 }
    );
  }

  try {
    const data = await fetchNhlPlayoffBracket(year);
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900",
      },
    });
  } catch (err) {
    if (err instanceof NhlApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Error in /api/playoffs/bracket:", err);
    return NextResponse.json(
      { error: "Failed to load playoff bracket." },
      { status: 500 }
    );
  }
}
