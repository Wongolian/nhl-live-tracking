import { NextRequest, NextResponse } from "next/server";
import {
  fetchEspnInjuriesByTeam,
  fetchEspnProbableGoalies,
  type EspnGameProbables,
  type EspnInjuryItem,
} from "@/lib/espn/nhl";
import { getTeamByAbbrev } from "@/lib/teams";

export interface EspnMatchupPayload {
  awayInjuries: EspnInjuryItem[];
  homeInjuries: EspnInjuryItem[];
  probables: EspnGameProbables | null;
}

export async function GET(request: NextRequest) {
  const awayRaw = request.nextUrl.searchParams.get("away") ?? "";
  const homeRaw = request.nextUrl.searchParams.get("home") ?? "";
  const dateParam = request.nextUrl.searchParams.get("date");

  const away = getTeamByAbbrev(awayRaw)?.abbrev ?? null;
  const home = getTeamByAbbrev(homeRaw)?.abbrev ?? null;

  if (!away || !home) {
    return NextResponse.json(
      { error: "Valid away and home team abbreviations are required." },
      { status: 400 }
    );
  }

  const [injuriesByTeam, probablesByMatchup] = await Promise.all([
    fetchEspnInjuriesByTeam(),
    fetchEspnProbableGoalies(dateParam),
  ]);

  const payload: EspnMatchupPayload = {
    awayInjuries: injuriesByTeam[away] ?? [],
    homeInjuries: injuriesByTeam[home] ?? [],
    probables: probablesByMatchup[`${away}@${home}`] ?? null,
  };

  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
    },
  });
}
