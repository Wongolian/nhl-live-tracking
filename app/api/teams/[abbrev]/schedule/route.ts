import { NextRequest, NextResponse } from "next/server";
import { MONTH_REGEX, TEAM_ABBREV_REGEX } from "@/lib/cacheKeys";
import {
  fetchNhlClubScheduleMonth,
  LIVE_CACHE_CONTROL,
  NhlApiError,
} from "@/lib/nhl";

export async function GET(
  request: NextRequest,
  context: RouteContext<"/api/teams/[abbrev]/schedule">
) {
  const { abbrev } = await context.params;
  const code = abbrev.toUpperCase();

  if (!TEAM_ABBREV_REGEX.test(code)) {
    return NextResponse.json(
      { error: "Invalid team abbreviation." },
      { status: 400 }
    );
  }

  const month = (request.nextUrl.searchParams.get("month") ?? "now").trim();
  if (month !== "now" && !MONTH_REGEX.test(month)) {
    return NextResponse.json(
      { error: "Invalid month parameter. Expected 'now' or YYYY-MM." },
      { status: 400 }
    );
  }

  try {
    const data = await fetchNhlClubScheduleMonth(code, month);
    if (!data) {
      return NextResponse.json(
        { error: "Monthly schedule not found." },
        { status: 404 }
      );
    }

    return NextResponse.json(data, {
      headers: { "Cache-Control": LIVE_CACHE_CONTROL },
    });
  } catch (err) {
    console.error("Error fetching team monthly schedule:", err);
    const status = err instanceof NhlApiError ? err.status : 502;
    const message =
      err instanceof Error ? err.message : "Failed to fetch team schedule";
    return NextResponse.json({ error: message }, { status });
  }
}
