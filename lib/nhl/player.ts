import { cacheLife } from "next/cache";
import { PLAYER_ID_REGEX } from "@/lib/cacheKeys";
import { NHL_API_BASE, NhlApiError } from "./client";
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
  const res = await fetch(`${NHL_API_BASE}/player/${id}/landing`);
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
  const res = await fetch(`${NHL_API_BASE}/player/${id}/game-log/now`);
  if (res.status === 404) {
    cacheLife("leagueData");
    return null;
  }
  if (!res.ok) {
    return null;
  }

  cacheLife("leagueData");
  return (await res.json()) as NhlPlayerGameLogResponse;
}
