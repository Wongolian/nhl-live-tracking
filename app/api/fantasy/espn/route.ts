import { NextRequest, NextResponse } from "next/server";
import { parseEspnFantasyLeague } from "@/lib/espn/fantasy";
import { fetchWithTimeout } from "@/lib/nhl/client";
import { getDefaultEspnSeasonYear } from "@/lib/schedule-strength";

const ESPN_FANTASY_BASE =
  "https://lm-api-reads.fantasy.espn.com/apis/v3/games/fhl/seasons";

interface EspnFantasyRequestBody {
  leagueId?: string;
  seasonId?: string | number;
  espnS2?: string;
  swid?: string;
}

/**
 * Proxies read-only league settings, standings, matchups, and rosters from ESPN's Fantasy Hockey API (`fhl`).
 * Runs with `cache: "no-store"` because user-supplied `espn_s2`/`SWID` cookies for private leagues must never be shared-cached.
 */
export async function POST(request: NextRequest) {
  let body: EspnFantasyRequestBody;
  try {
    body = (await request.json()) as EspnFantasyRequestBody;
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const leagueId = String(body.leagueId ?? "").trim();
  const defaultSeason = getDefaultEspnSeasonYear();
  const seasonNum = Number(body.seasonId ?? defaultSeason);

  if (!/^\d{3,12}$/.test(leagueId)) {
    return NextResponse.json(
      { error: "Enter a valid numeric ESPN League ID." },
      { status: 400 }
    );
  }
  if (!Number.isInteger(seasonNum) || seasonNum < 2018 || seasonNum > 2035) {
    return NextResponse.json(
      {
        error: `Enter a valid 4-digit ESPN season year (e.g. ${defaultSeason}).`,
      },
      { status: 400 }
    );
  }

  const url = `${ESPN_FANTASY_BASE}/${seasonNum}/segments/0/leagues/${leagueId}?view=mTeam&view=mRoster&view=mMatchup&view=mSettings`;

  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  // Optional user-supplied credentials for their own private ESPN league.
  const espnS2 = body.espnS2?.trim();
  const swid = body.swid?.trim();
  if (espnS2 && swid) {
    if (/[\r\n;]/.test(espnS2) || /[\r\n;]/.test(swid)) {
      return NextResponse.json(
        { error: "Invalid characters in ESPN cookie credentials." },
        { status: 400 }
      );
    }
    const normalizedSwid =
      swid.startsWith("{") && swid.endsWith("}") ? swid : `{${swid}}`;
    headers.Cookie = `espn_s2=${espnS2}; SWID=${normalizedSwid}`;
  }

  try {
    const upstream = await fetchWithTimeout(
      url,
      {
        method: "GET",
        headers,
        cache: "no-store",
      },
      12_000
    );

    if (upstream.status === 401 || upstream.status === 403) {
      return NextResponse.json(
        {
          error:
            "This ESPN league is private. Enable Private League and enter your SWID and espn_s2 cookies from ESPN.",
          requiresAuth: true,
        },
        { status: 401 }
      );
    }

    if (upstream.status === 404) {
      return NextResponse.json(
        {
          error: `League #${leagueId} was not found for season ${seasonNum}. Double-check your League ID and season year.`,
        },
        { status: 404 }
      );
    }

    if (!upstream.ok) {
      return NextResponse.json(
        { error: `ESPN Fantasy API returned HTTP ${upstream.status}.` },
        { status: 502 }
      );
    }

    const raw: unknown = await upstream.json();
    const parsed = parseEspnFantasyLeague(raw, leagueId, seasonNum);
    if (!parsed) {
      return NextResponse.json(
        {
          error:
            "ESPN returned an unexpected league payload. Confirm this is an NHL Fantasy Hockey league.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json(parsed, {
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to reach the ESPN Fantasy API right now." },
      { status: 502 }
    );
  }
}
