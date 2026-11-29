import { cacheLife } from "next/cache";
import { DATE_REGEX, GAME_ID_REGEX } from "./cacheKeys";

const NHL_SCORE_BASE = "https://api-web.nhle.com/v1/score";
const NHL_GAMECENTER_BASE = "https://api-web.nhle.com/v1/gamecenter";

export const LIVE_CACHE_CONTROL =
  "public, max-age=5, s-maxage=15, stale-while-revalidate=30";
export const COMPLETED_CACHE_CONTROL =
  "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400";

export class NhlApiError extends Error {
  status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = "NhlApiError";
    this.status = status;
  }
}

export interface NhlGameDetailsPayload {
  boxscore: Record<string, unknown> | null;
  landing: Record<string, unknown> | null;
}

export function isCompletedGameState(gameState: unknown): boolean {
  return gameState === "OFF" || gameState === "FINAL";
}

export function areAllScoreboardGamesFinished(
  data: Record<string, unknown> | null | undefined
): boolean {
  const games = data?.games;
  if (!Array.isArray(games) || games.length === 0) return false;
  return games.every(
    (game) =>
      typeof game === "object" &&
      game !== null &&
      isCompletedGameState((game as Record<string, unknown>).gameState)
  );
}

export function isGameDetailsFinished(
  data: NhlGameDetailsPayload | null | undefined
): boolean {
  if (!data) return false;
  const gameState = data.boxscore?.gameState ?? data.landing?.gameState;
  return isCompletedGameState(gameState);
}

export async function fetchNhlScores(
  date: string | null = null
): Promise<Record<string, unknown>> {
  "use cache";

  if (date && !DATE_REGEX.test(date)) {
    throw new NhlApiError("Invalid date format. Expected YYYY-MM-DD.", 400);
  }

  const targetUrl = date
    ? `${NHL_SCORE_BASE}/${date}`
    : `${NHL_SCORE_BASE}/now`;

  const res = await fetch(targetUrl);
  if (!res.ok) {
    throw new NhlApiError("Failed to fetch NHL scores upstream", res.status);
  }

  const data = (await res.json()) as Record<string, unknown>;
  if (date && areAllScoreboardGamesFinished(data)) {
    cacheLife("completed");
  } else {
    cacheLife("liveScores");
  }

  return data;
}

export async function fetchNhlGameDetails(
  gameId: string
): Promise<NhlGameDetailsPayload | null> {
  "use cache";

  if (!GAME_ID_REGEX.test(String(gameId))) {
    throw new NhlApiError(
      "Invalid gameId. Expected a 10-digit NHL game ID.",
      400
    );
  }

  const [boxscoreRes, landingRes] = await Promise.all([
    fetch(`${NHL_GAMECENTER_BASE}/${gameId}/boxscore`),
    fetch(`${NHL_GAMECENTER_BASE}/${gameId}/landing`),
  ]);

  if (boxscoreRes.status === 404 && landingRes.status === 404) {
    cacheLife("liveScores");
    return null;
  }

  const boxscore = boxscoreRes.ok
    ? ((await boxscoreRes.json()) as Record<string, unknown>)
    : null;
  const landing = landingRes.ok
    ? ((await landingRes.json()) as Record<string, unknown>)
    : null;

  if (!boxscore && !landing) {
    throw new NhlApiError(
      "Failed to fetch game details upstream",
      boxscoreRes.status || landingRes.status || 502
    );
  }

  const payload: NhlGameDetailsPayload = { boxscore, landing };
  if (isGameDetailsFinished(payload)) {
    cacheLife("completed");
  } else {
    cacheLife("gameDetails");
  }

  return payload;
}
