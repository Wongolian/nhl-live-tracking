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
  input: ResolvePlayerInput
): Promise<WatchedPlayer | null> {
  const query = input.fullName.trim();
  if (!query) return null;

  try {
    const url = `https://search.d3.nhle.com/api/v1/search/player?culture=en-us&limit=6&q=${encodeURIComponent(query)}&active=true`;
    const res = await fetchWithTimeout(
      url,
      { next: { revalidate: 3600 } },
      8_000
    );
    if (!res.ok) return null;
    const hits = (await res.json()) as RawNhlSearchHit[];
    if (!Array.isArray(hits) || hits.length === 0) return null;

    const targetNorm = normName(query);
    const targetTeam = input.nhlTeamAbbrev?.toUpperCase() ?? null;

    const exact =
      hits.find(
        (h) =>
          h.name &&
          normName(h.name) === targetNorm &&
          (!targetTeam || h.teamAbbrev?.toUpperCase() === targetTeam)
      ) ??
      hits.find((h) => h.name && normName(h.name) === targetNorm) ??
      hits.find(
        (h) => targetTeam && h.teamAbbrev?.toUpperCase() === targetTeam
      ) ??
      hits[0];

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
    players = Array.isArray(body.players) ? body.players.slice(0, 24) : [];
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  // Process in bounded batches of 6 to avoid hitting upstream rate limits.
  const settled: (WatchedPlayer | null)[] = [];
  for (let i = 0; i < players.length; i += 6) {
    const batch = await Promise.all(
      players.slice(i, i + 6).map(resolveSinglePlayer)
    );
    settled.push(...batch);
  }
  const resolved = settled.filter((p): p is WatchedPlayer => p !== null);

  return NextResponse.json({
    resolved,
    matchedCount: resolved.length,
    requestedCount: players.length,
  });
}
