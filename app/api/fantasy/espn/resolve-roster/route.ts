import { mapLimited } from "@/lib/parallel";
import { NextRequest, NextResponse } from "next/server";
import { fetchWithTimeout } from "@/lib/nhl/client";
import type { WatchedPlayer } from "@/lib/watchlist";

interface ResolvePlayerInput {
  fullName: string;
  nhlTeamAbbrev?: string | null;
  position?: string;
  lineupSlot?: string;
  slotGroup?: "active" | "bench" | "ir";
}

interface RawNhlSearchHit {
  playerId?: string | number;
  name?: string;
  teamAbbrev?: string;
  positionCode?: string;
  active?: boolean;
}

function normName(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

async function resolveSinglePlayer(
  input: ResolvePlayerInput,
): Promise<WatchedPlayer | null> {
  const query = input.fullName.trim();
  if (!query) return null;

  try {
    const url = `https://search.d3.nhle.com/api/v1/search/player?culture=en-us&limit=6&q=${encodeURIComponent(query)}&active=true`;
    const res = await fetchWithTimeout(
      url,
      { next: { revalidate: 3600 } },
      8_000,
    );
    if (!res.ok) return null;
    const hits = (await res.json()) as RawNhlSearchHit[];
    if (!Array.isArray(hits) || hits.length === 0) return null;

    const targetNorm = normName(query);
    const targetTeam = input.nhlTeamAbbrev?.toUpperCase() ?? null;

    const matches = hits.filter(
      (h) => h.name && normName(h.name) === targetNorm && h.active !== false,
    );
    const candidates =
      matches.length > 1 && targetTeam
        ? matches.filter((h) => h.teamAbbrev?.toUpperCase() === targetTeam)
        : matches;
    const exact = candidates.length === 1 ? candidates[0] : null;
    if (!exact?.playerId) return null;
    return {
      id: String(exact.playerId),
      name: exact.name ?? query,
      teamAbbrev: exact.teamAbbrev ?? targetTeam ?? "NHL",
      position: exact.positionCode ?? input.position ?? "F",
      ...(input.lineupSlot ? { lineupSlot: input.lineupSlot } : {}),
      ...(input.slotGroup ? { slotGroup: input.slotGroup } : {}),
    };
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  let players: ResolvePlayerInput[] = [];
  try {
    const body = (await request.json()) as { players?: ResolvePlayerInput[] };
    if (
      !Array.isArray(body?.players) ||
      body.players.length > 24 ||
      body.players.some(
        (p) =>
          !p ||
          typeof p.fullName !== "string" ||
          !p.fullName.trim() ||
          p.fullName.length > 120 ||
          [p.position, p.nhlTeamAbbrev, p.lineupSlot].some(
            (v) => v != null && typeof v !== "string",
          ) ||
          (p.slotGroup != null &&
            !["active", "bench", "ir"].includes(p.slotGroup)),
      )
    ) {
      return NextResponse.json({ error: "Invalid roster." }, { status: 400 });
    }
    players = body.players;
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 },
    );
  }

  const settled = await mapLimited(players, 6, resolveSinglePlayer);
  const resolved = settled.filter((p): p is WatchedPlayer => p !== null);

  return NextResponse.json({
    resolved,
    unresolved: players.filter((_, i) => !settled[i]).map((p) => p.fullName),
    matchedCount: resolved.length,
    requestedCount: players.length,
  });
}
