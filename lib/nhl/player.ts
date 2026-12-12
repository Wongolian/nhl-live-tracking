import { cacheLife } from "next/cache";
import { PLAYER_ID_REGEX } from "@/lib/cacheKeys";
import { fetchWithTimeout, NHL_API_BASE, NhlApiError } from "./client";
import type {
  NhlPlayerGameLogResponse,
  NhlPlayerLandingResponse,
} from "./types";

function validatePlayerId(playerId: string): string {
  const clean = String(playerId).trim();
  if (!PLAYER_ID_REGEX.test(clean)) {
    throw new NhlApiError("Invalid NHL player ID.", 400);
  }
  return clean;
}

export async function fetchNhlPlayerLanding(
  playerId: string
): Promise<NhlPlayerLandingResponse | null> {
  "use cache";

  const id = validatePlayerId(playerId);
  const res = await fetchWithTimeout(`${NHL_API_BASE}/player/${id}/landing`);
  if (res.status === 404) {
    cacheLife("leagueData");
    return null;
  }
  if (!res.ok) {
    throw new NhlApiError(
      "Failed to fetch player profile upstream",
      res.status
    );
  }

  cacheLife("leagueData");
  return (await res.json()) as NhlPlayerLandingResponse;
}

export async function fetchNhlPlayerGameLog(
  playerId: string
): Promise<NhlPlayerGameLogResponse | null> {
  "use cache";

  const id = validatePlayerId(playerId);
  const res = await fetchWithTimeout(
    `${NHL_API_BASE}/player/${id}/game-log/now`
  );
  if (res.status === 404) {
    cacheLife("leagueData");
    return null;
  }
  if (!res.ok) {
    cacheLife("liveScores");
    return null;
  }

  cacheLife("leagueData");
  return (await res.json()) as NhlPlayerGameLogResponse;
}

export interface NhlPlayerSearchHit {
  playerId?: string | number;
  name?: string;
  positionCode?: string;
  teamAbbrev?: string | null;
  lastTeamAbbrev?: string | null;
  lastSeasonId?: string | null;
  sweaterNumber?: number | null;
  active?: boolean;
}

export async function fetchNhlPlayerSearch(
  query: string
): Promise<NhlPlayerSearchHit[]> {
  "use cache";

  const clean = query.trim();
  if (clean.length < 2) {
    cacheLife("leagueData");
    return [];
  }

  const url = `https://search.d3.nhle.com/api/v1/search/player?culture=en-us&limit=20&q=${encodeURIComponent(
    clean
  )}`;
  const res = await fetchWithTimeout(url);
  if (!res.ok) {
    throw new NhlApiError("Upstream player search unavailable", res.status);
  }

  cacheLife("leagueData");
  const raw = (await res.json()) as NhlPlayerSearchHit[];
  return Array.isArray(raw) ? raw : [];
}
