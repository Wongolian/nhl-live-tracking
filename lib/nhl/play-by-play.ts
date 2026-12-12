import { cacheLife } from "next/cache";
import { GAME_ID_REGEX } from "@/lib/cacheKeys";
import { isGameFinished } from "@/lib/gameStatus";
import { fetchWithTimeout, NHL_GAMECENTER_BASE, NhlApiError } from "./client";
import type { NhlPlayByPlayResponse } from "./types";

export async function fetchNhlPlayByPlay(
  gameId: string
): Promise<NhlPlayByPlayResponse | null> {
  "use cache";

  if (!GAME_ID_REGEX.test(String(gameId))) {
    throw new NhlApiError(
      "Invalid gameId. Expected a 10-digit NHL game ID.",
      400
    );
  }

  const res = await fetchWithTimeout(
    `${NHL_GAMECENTER_BASE}/${gameId}/play-by-play`
  );
  if (res.status === 404) {
    cacheLife("liveScores");
    return null;
  }

  if (!res.ok) {
    throw new NhlApiError(
      "Failed to fetch game play-by-play upstream",
      res.status
    );
  }

  const data = (await res.json()) as NhlPlayByPlayResponse;
  if (isGameFinished(data.gameState)) {
    cacheLife("completed");
  } else {
    cacheLife("gameDetails");
  }

  return data;
}
