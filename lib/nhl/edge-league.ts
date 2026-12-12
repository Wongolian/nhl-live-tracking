import { cacheLife } from "next/cache";
import { fetchWithTimeout, NHL_API_BASE } from "./client";
import type { NhlLocalizedString } from "./types";

export interface EdgeTopPlayerRef {
  id?: number;
  slug?: string;
  firstName?: NhlLocalizedString;
  lastName?: NhlLocalizedString;
  headshot?: string;
  position?: string;
  sweaterNumber?: number;
  team?: {
    abbrev?: string;
    commonName?: NhlLocalizedString;
    teamLogo?: { light?: string; dark?: string };
  };
}

export interface EdgeImperialMetric {
  imperial?: number;
  metric?: number;
}

export interface EdgeSpeedLeaderEntry {
  player: EdgeTopPlayerRef;
  maxSpeed?: EdgeImperialMetric;
  burstsOver22?: number;
  bursts20To22?: number;
  bursts18To20?: number;
}

export interface EdgeShotSpeedLeaderEntry {
  player: EdgeTopPlayerRef;
  hardestShot?: EdgeImperialMetric;
  shotAttemptsOver100?: number;
  shotAttempts90To100?: number;
  shotAttempts80To90?: number;
}

export interface EdgeDistanceLeaderEntry {
  player: EdgeTopPlayerRef;
  distanceTotal?: EdgeImperialMetric;
  distancePer60?: EdgeImperialMetric;
  distanceMaxPerGame?: EdgeImperialMetric;
}

export interface EdgeZoneTimeLeaderEntry {
  player: EdgeTopPlayerRef;
  offensiveZoneTime?: number;
  neutralZoneTime?: number;
  defensiveZoneTime?: number;
}

export interface EdgeGoalieLandingLeaders {
  highDangerSavePctg?: { player: EdgeTopPlayerRef; savePctg?: number };
  highDangerSaves?: { player: EdgeTopPlayerRef; saves?: number };
  highDangerGoalsAgainst?: { player: EdgeTopPlayerRef; goalsAgainst?: number };
  savePctg5v5?: { player: EdgeTopPlayerRef; savePctg?: number };
  gamesAbove900?: { player: EdgeTopPlayerRef; games?: number };
}

export interface EdgeLeagueHubPayload {
  speedTop10: EdgeSpeedLeaderEntry[];
  shotSpeedTop10: EdgeShotSpeedLeaderEntry[];
  distanceTop10: EdgeDistanceLeaderEntry[];
  zoneTimeTop10: EdgeZoneTimeLeaderEntry[];
  goalieLeaders: EdgeGoalieLandingLeaders | null;
}

export function extractEdgePlayerId(player: EdgeTopPlayerRef): number | null {
  if (typeof player.id === "number") return player.id;
  if (player.slug) {
    const match = player.slug.match(/(\d{5,9})$/);
    if (match) return Number(match[1]);
  }
  return null;
}

async function safeJson<T>(
  url: string,
  fallback: T
): Promise<{ data: T; ok: boolean }> {
  try {
    const res = await fetchWithTimeout(url);
    if (!res.ok) return { data: fallback, ok: false };
    return { data: (await res.json()) as T, ok: true };
  } catch {
    return { data: fallback, ok: false };
  }
}

export async function fetchEdgeLeagueHub(): Promise<EdgeLeagueHubPayload> {
  "use cache";

  const [speedRes, shotSpeedRes, distanceRes, zoneTimeRes, goalieRes] =
    await Promise.all([
      safeJson<EdgeSpeedLeaderEntry[]>(
        `${NHL_API_BASE}/edge/skater-speed-top-10/all/max/now`,
        []
      ),
      safeJson<EdgeShotSpeedLeaderEntry[]>(
        `${NHL_API_BASE}/edge/skater-shot-speed-top-10/all/max/now`,
        []
      ),
      safeJson<EdgeDistanceLeaderEntry[]>(
        `${NHL_API_BASE}/edge/skater-distance-top-10/all/all/total/now`,
        []
      ),
      safeJson<EdgeZoneTimeLeaderEntry[]>(
        `${NHL_API_BASE}/edge/skater-zone-time-top-10/all/all/offensive/now`,
        []
      ),
      safeJson<{ leaders?: EdgeGoalieLandingLeaders } | null>(
        `${NHL_API_BASE}/edge/goalie-landing/now`,
        null
      ),
    ]);

  const anyFailed =
    !speedRes.ok ||
    !shotSpeedRes.ok ||
    !distanceRes.ok ||
    !zoneTimeRes.ok ||
    !goalieRes.ok;
  if (anyFailed) {
    cacheLife("liveScores");
  } else {
    cacheLife("leagueData");
  }

  return {
    speedTop10: Array.isArray(speedRes.data) ? speedRes.data : [],
    shotSpeedTop10: Array.isArray(shotSpeedRes.data) ? shotSpeedRes.data : [],
    distanceTop10: Array.isArray(distanceRes.data) ? distanceRes.data : [],
    zoneTimeTop10: Array.isArray(zoneTimeRes.data) ? zoneTimeRes.data : [],
    goalieLeaders: goalieRes.data?.leaders ?? null,
  };
}
