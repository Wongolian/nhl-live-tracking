import { cacheLife } from "next/cache";
import { GAME_ID_REGEX } from "@/lib/cacheKeys";
import { isGameFinished } from "@/lib/gameStatus";
import { NHL_GAMECENTER_BASE, NhlApiError } from "./client";
import type {
  NhlBoxscoreResponse,
  NhlGameDetailsPayload,
  NhlLandingResponse,
  NhlRightRailResponse,
} from "./types";

export function isGameDetailsFinished(
  data: NhlGameDetailsPayload | null | undefined
): boolean {
  if (!data) return false;
  const gameState = data.boxscore?.gameState ?? data.landing?.gameState;
  return isGameFinished(gameState);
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

  const [boxscoreRes, landingRes, rightRailRes] = await Promise.all([
    fetch(`${NHL_GAMECENTER_BASE}/${gameId}/boxscore`),
    fetch(`${NHL_GAMECENTER_BASE}/${gameId}/landing`),
    fetch(`${NHL_GAMECENTER_BASE}/${gameId}/right-rail`).catch(() => null),
  ]);

  if (boxscoreRes.status === 404 && landingRes.status === 404) {
    cacheLife("liveScores");
    return null;
  }

  const boxscore = boxscoreRes.ok
    ? ((await boxscoreRes.json()) as NhlBoxscoreResponse)
    : null;
  const landing = landingRes.ok
    ? ((await landingRes.json()) as NhlLandingResponse)
    : null;
  const rightRail =
    rightRailRes && rightRailRes.ok
      ? ((await rightRailRes.json()) as NhlRightRailResponse)
      : null;

  if (!boxscore && !landing) {
    throw new NhlApiError(
      "Failed to fetch game details upstream",
      boxscoreRes.status || landingRes.status || 502
    );
  }

  const payload: NhlGameDetailsPayload = { boxscore, landing, rightRail };
  if (isGameDetailsFinished(payload)) {
    cacheLife("completed");
  } else {
    cacheLife("gameDetails");
  }

  return payload;
}
