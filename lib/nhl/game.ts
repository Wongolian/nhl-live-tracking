import { retrySeconds } from "@/lib/fetcher";
import { cacheLife } from "next/cache";
import { GAME_ID_REGEX } from "@/lib/cacheKeys";
import { isGameFinished } from "@/lib/gameStatus";
import { fetchWithTimeout, NHL_GAMECENTER_BASE, NhlApiError } from "./client";
import type {
  NhlBoxscoreResponse,
  NhlGameDetailsPayload,
  NhlLandingResponse,
  NhlRightRailResponse,
} from "./types";

/** Returns true when either boxscore or landing reports a finished game state (`OFF` / `FINAL`). */
export function isGameDetailsFinished(
  data: NhlGameDetailsPayload | null | undefined,
): boolean {
  if (!data) return false;
  const gameState = data.boxscore?.gameState ?? data.landing?.gameState;
  return isGameFinished(gameState);
}

/**
 * Fetches boxscore, landing, and right-rail payloads for a 10-digit NHL game ID in parallel.
 * Uses a long `"completed"` cache profile once finished, or `"gameDetails"` while live/upcoming.
 * Right-rail failures degrade to `null` because secondary series/team-stat cards are optional.
 */
export async function fetchNhlGameDetails(
  gameId: string,
): Promise<NhlGameDetailsPayload | null> {
  if (!GAME_ID_REGEX.test(String(gameId))) {
    throw new NhlApiError(
      "Invalid gameId. Expected a 10-digit NHL game ID.",
      400,
    );
  }

  const result = await cachedGame(gameId);
  if (result && "retryAt" in result) {
    throw new NhlApiError(
      "Game data temporarily rate limited.",
      429,
      Math.max(1, Math.ceil((result.retryAt - Date.now()) / 1000)),
    );
  }
  return result;
}

// Carry rate limits as data across the cache boundary. Next sanitizes thrown
// errors in production, so custom status properties would otherwise be lost.
async function cachedGame(
  gameId: string,
): Promise<NhlGameDetailsPayload | { retryAt: number } | null> {
  "use cache";
  async function load<T>(path: string) {
    try {
      const res = await fetchWithTimeout(
        NHL_GAMECENTER_BASE + "/" + gameId + "/" + path,
      );
      if (!res.ok)
        return {
          status: res.status,
          data: null,
          retry:
            res.status === 429
              ? retrySeconds(res.headers.get("retry-after")) || 60
              : 0,
        };
      const data = await res.json();
      if (
        !data ||
        typeof data !== "object" ||
        Array.isArray(data) ||
        (path !== "right-rail" &&
          (!data.homeTeam ||
            !data.awayTeam ||
            (data.id != null && String(data.id) !== gameId)))
      ) {
        throw new Error("Invalid game data");
      }
      return { status: 200, data: data as T };
    } catch {
      return { status: 502, data: null };
    }
  }
  const [box, game, rail] = await Promise.all([
    load<NhlBoxscoreResponse>("boxscore"),
    load<NhlLandingResponse>("landing"),
    load<NhlRightRailResponse>("right-rail"),
  ]);
  const boxscore = box.data,
    landing = game.data,
    rightRail = rail.data;
  if (!boxscore && !landing) {
    if (box.status === 404 && game.status === 404) {
      cacheLife("liveScores");
      return null;
    }
    const wait = Math.ceil(Math.max(box.retry ?? 0, game.retry ?? 0));
    if (wait) {
      cacheLife({ stale: 0, revalidate: wait, expire: wait + 1 });
      return { retryAt: Date.now() + wait * 1000 };
    }
    throw new NhlApiError("Game feeds unavailable");
  }

  const payload: NhlGameDetailsPayload = { boxscore, landing, rightRail };
  if (!boxscore || !landing || !rightRail) cacheLife("liveScores");
  else if (isGameDetailsFinished(payload)) {
    cacheLife("completed");
  } else {
    cacheLife("gameDetails");
  }

  return payload;
}
