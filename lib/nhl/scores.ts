import { cacheLife } from "next/cache";
import { isCalendarDate } from "@/lib/cacheKeys";
import { isGameFinished } from "@/lib/gameStatus";
import { fetchWithTimeout, NHL_SCORE_BASE, NhlApiError } from "./client";
import type { NhlScoreboardResponse } from "./types";

export function areAllScoreboardGamesFinished(
  data: NhlScoreboardResponse | null | undefined
): boolean {
  const games = data?.games;
  if (!Array.isArray(games) || games.length === 0) return false;
  return games.every((game) => isGameFinished(game.gameState));
}

export async function fetchNhlScores(
  date: string | null = null
): Promise<NhlScoreboardResponse> {
  "use cache";

  if (date && !isCalendarDate(date)) {
    throw new NhlApiError("Invalid date format. Expected YYYY-MM-DD.", 400);
  }

  const targetUrl = date
    ? `${NHL_SCORE_BASE}/${date}`
    : `${NHL_SCORE_BASE}/now`;

  const res = await fetchWithTimeout(targetUrl);
  if (!res.ok) {
    throw new NhlApiError("Failed to fetch NHL scores upstream", res.status);
  }

  const data = (await res.json()) as NhlScoreboardResponse;
  if (date && areAllScoreboardGamesFinished(data)) {
    cacheLife("completed");
  } else {
    cacheLife("liveScores");
  }

  return data;
}
