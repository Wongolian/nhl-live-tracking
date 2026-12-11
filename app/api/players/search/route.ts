import { NextRequest, NextResponse } from "next/server";

interface RawPlayerSearchHit {
  playerId?: string | number;
  name?: string;
  positionCode?: string;
  teamAbbrev?: string | null;
  lastTeamAbbrev?: string | null;
  lastSeasonId?: string | null;
  sweaterNumber?: number | null;
  active?: boolean;
}

export interface PlayerSearchResultItem {
  id: string;
  name: string;
  position: string;
  teamAbbrev: string | null;
  sweaterNumber: number | null;
  active: boolean;
  headshot: string;
}

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) {
    return NextResponse.json({ results: [] as PlayerSearchResultItem[] });
  }

  try {
    const url = `https://search.d3.nhle.com/api/v1/search/player?culture=en-us&limit=20&q=${encodeURIComponent(
      q
    )}`;
    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) {
      return NextResponse.json(
        { error: "Upstream player search unavailable", results: [] },
        { status: res.status }
      );
    }

    const raw = (await res.json()) as RawPlayerSearchHit[];
    const hits = Array.isArray(raw) ? raw : [];

    // Prefer active players, then those with a recent season ID
    const sorted = [...hits].sort((a, b) => {
      const aActive = a.active ? 1 : 0;
      const bActive = b.active ? 1 : 0;
      if (aActive !== bActive) return bActive - aActive;
      const aSeason = Number(a.lastSeasonId ?? 0);
      const bSeason = Number(b.lastSeasonId ?? 0);
      return bSeason - aSeason;
    });

    const results: PlayerSearchResultItem[] = [];
    const seen = new Set<string>();

    for (const hit of sorted) {
      const id = String(hit.playerId ?? "").trim();
      const name = String(hit.name ?? "").trim();
      if (!id || !name || seen.has(id)) continue;
      seen.add(id);

      const team = hit.teamAbbrev || hit.lastTeamAbbrev || null;
      const season = hit.lastSeasonId || null;
      const headshot =
        season && team
          ? `https://assets.nhle.com/mugs/nhl/${season}/${team}/${id}.png`
          : `https://assets.nhle.com/mugs/nhl/latest/${id}.png`;

      results.push({
        id,
        name,
        position: hit.positionCode || "F",
        teamAbbrev: team,
        sweaterNumber:
          typeof hit.sweaterNumber === "number" ? hit.sweaterNumber : null,
        active: Boolean(hit.active),
        headshot,
      });

      if (results.length >= 12) break;
    }

    return NextResponse.json(
      { results },
      {
        headers: {
          "Cache-Control":
            "public, s-maxage=3600, stale-while-revalidate=86400",
        },
      }
    );
  } catch (err) {
    console.error("Error in /api/players/search:", err);
    return NextResponse.json(
      { error: "Failed to search NHL players", results: [] },
      { status: 500 }
    );
  }
}
