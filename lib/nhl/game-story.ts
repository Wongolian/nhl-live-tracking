import { cacheLife } from "next/cache";
import { GAME_ID_REGEX } from "@/lib/cacheKeys";
import { isGameFinished } from "@/lib/gameStatus";
import { fetchWithTimeout, NHL_API_BASE, NhlApiError } from "./client";
import type {
  NhlLocalizedString,
  NhlPenaltyPeriodBlock,
  NhlPeriodDescriptor,
  NhlRightRailTeamStat,
  NhlScoringPeriodBlock,
  NhlTeamSummary,
  NhlThreeStar,
} from "./types";

export interface NhlGameStoryVideo {
  threeMinRecap?: number;
  threeMinRecapFr?: number;
  condensedGame?: number;
  condensedGameFr?: number;
}

export interface NhlGameStoryResponse {
  id: number;
  season?: number;
  gameType?: number;
  limitedScoring?: boolean;
  gameDate?: string;
  venue?: NhlLocalizedString;
  venueLocation?: NhlLocalizedString;
  startTimeUTC?: string;
  gameState: string;
  gameScheduleState?: string;
  awayTeam: NhlTeamSummary;
  homeTeam: NhlTeamSummary;
  periodDescriptor?: NhlPeriodDescriptor;
  clock?: {
    timeRemaining?: string;
    secondsRemaining?: number;
    running?: boolean;
    inIntermission?: boolean;
  };
  threeMinRecap?: number;
  condensedGame?: number;
  summary?: {
    scoring?: NhlScoringPeriodBlock[];
    threeStars?: NhlThreeStar[];
    teamGameStats?: NhlRightRailTeamStat[];
    penalties?: NhlPenaltyPeriodBlock[];
    gameVideo?: NhlGameStoryVideo;
  };
  story?: {
    headline?: string;
    summary?: string;
    bullets?: string[];
  };
}

/**
 * Fetches the official WSC Game Story (`/v1/wsc/game-story/{gameId}`) payload
 * containing chronological scoring narratives, video recaps, and game stats.
 */
export async function fetchNhlGameStory(
  gameId: string
): Promise<NhlGameStoryResponse | null> {
  "use cache";

  if (!GAME_ID_REGEX.test(String(gameId))) {
    throw new NhlApiError(
      "Invalid gameId. Expected a 10-digit NHL game ID.",
      400
    );
  }

  try {
    const res = await fetchWithTimeout(
      `${NHL_API_BASE}/wsc/game-story/${gameId}`
    );
    if (res.status === 404 || !res.ok) {
      cacheLife("liveScores");
      return null;
    }

    const data = (await res.json()) as NhlGameStoryResponse;
    if (isGameFinished(data.gameState)) {
      cacheLife("completed");
    } else {
      cacheLife("gameDetails");
    }
    return data;
  } catch {
    cacheLife("liveScores");
    return null;
  }
}
