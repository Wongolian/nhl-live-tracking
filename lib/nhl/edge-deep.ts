import { cacheLife } from "next/cache";
import { PLAYER_ID_REGEX } from "@/lib/cacheKeys";
import { fetchWithTimeout, NHL_API_BASE, NhlApiError } from "./client";
import type { NhlLocalizedString } from "./types";

export interface EdgeDeepMeasurement {
  imperial?: number;
  metric?: number;
}

export interface EdgeSpeedBurstEntry {
  gameDate?: string;
  gameCenterLink?: string;
  awayTeam?: { abbrev?: string; score?: number };
  homeTeam?: { abbrev?: string; score?: number };
  periodDescriptor?: { number?: number; periodType?: string };
  timeInPeriod?: string;
  skatingSpeed?: EdgeDeepMeasurement;
  player?: {
    id?: number;
    firstName?: NhlLocalizedString;
    lastName?: NhlLocalizedString;
  };
}

export interface EdgeShotSpeedEntry {
  gameDate?: string;
  gameCenterLink?: string;
  awayTeam?: { abbrev?: string; score?: number };
  homeTeam?: { abbrev?: string; score?: number };
  periodDescriptor?: { number?: number; periodType?: string };
  timeInPeriod?: string;
  shotSpeed?: EdgeDeepMeasurement;
  player?: {
    id?: number;
    firstName?: NhlLocalizedString;
    lastName?: NhlLocalizedString;
  };
}

export interface EdgeZoneStrengthRow {
  strengthCode?: string;
  offensiveZonePctg?: number;
  offensiveZoneLeagueAvg?: number;
  neutralZonePctg?: number;
  neutralZoneLeagueAvg?: number;
  defensiveZonePctg?: number;
  defensiveZoneLeagueAvg?: number;
}

export interface EdgeShotLocationRow {
  locationCode?: string;
  shots?: number;
  shotsLeagueAvg?: number;
  goals?: number;
  goalsLeagueAvg?: number;
  shootingPctg?: number;
  shootingPctgLeagueAvg?: number;
  savePctg?: number;
  savePctgLeagueAvg?: number;
}

export interface SkaterEdgeDeepPayload {
  speedDetail: {
    topSkatingSpeeds?: EdgeSpeedBurstEntry[];
  } | null;
  shotSpeedDetail: {
    hardestShots?: EdgeShotSpeedEntry[];
  } | null;
  zoneTimeDetail: {
    zoneTimeDetails?: EdgeZoneStrengthRow[];
  } | null;
  shotLocationDetail: {
    shotLocationDetails?: EdgeShotLocationRow[];
  } | null;
}

export interface Goalie5v5GameEntry {
  gameDate?: string;
  awayTeam?: { abbrev?: string; score?: number };
  homeTeam?: { abbrev?: string; score?: number };
  savePctg?: number;
  shots?: number;
  goalsAgainst?: number;
}

export interface GoalieEdgeDeepPayload {
  fiveOnFiveDetail: {
    last10Games?: Goalie5v5GameEntry[];
    savePctg5v5?: { value?: number; leagueAvg?: number; percentile?: number };
  } | null;
  shotLocationDetail: {
    shotLocationDetails?: EdgeShotLocationRow[];
  } | null;
  savePctgDetail: {
    savePctgDetails?: {
      strengthCode?: string;
      savePctg?: number;
      leagueAvg?: number;
    }[];
    last10Games?: {
      gameDate?: string;
      opponentAbbrev?: string;
      savePctg?: number;
      isQualityStart?: boolean;
    }[];
  } | null;
}

export interface TeamEdgeDeepPayload {
  speedDetail: {
    topSkatingSpeeds?: EdgeSpeedBurstEntry[];
  } | null;
  shotSpeedDetail: {
    hardestShots?: EdgeShotSpeedEntry[];
  } | null;
  zoneTimeDetail: {
    zoneTimeDetails?: EdgeZoneStrengthRow[];
  } | null;
  shotLocationDetail: {
    shotLocationDetails?: EdgeShotLocationRow[];
  } | null;
}

async function safeEdgeFetch<T>(url: string): Promise<T | null> {
  try {
    const res = await fetchWithTimeout(url);
    if (!res.ok) return null;
    const ct = res.headers.get("content-type") ?? "";
    if (!ct.includes("json")) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchSkaterEdgeDeep(
  playerId: string,
): Promise<SkaterEdgeDeepPayload> {
  "use cache";

  if (!PLAYER_ID_REGEX.test(String(playerId))) {
    throw new NhlApiError("Invalid playerId.", 400);
  }

  const [speedDetail, shotSpeedDetail, zoneTimeDetail, shotLocationDetail] =
    await Promise.all([
      safeEdgeFetch<SkaterEdgeDeepPayload["speedDetail"]>(
        `${NHL_API_BASE}/edge/skater-skating-speed-detail/${playerId}/now`,
      ),
      safeEdgeFetch<SkaterEdgeDeepPayload["shotSpeedDetail"]>(
        `${NHL_API_BASE}/edge/skater-shot-speed-detail/${playerId}/now`,
      ),
      safeEdgeFetch<SkaterEdgeDeepPayload["zoneTimeDetail"]>(
        `${NHL_API_BASE}/edge/skater-zone-time/${playerId}/now`,
      ),
      safeEdgeFetch<SkaterEdgeDeepPayload["shotLocationDetail"]>(
        `${NHL_API_BASE}/edge/skater-shot-location-detail/${playerId}/now`,
      ),
    ]);

  if (
    [speedDetail, shotSpeedDetail, zoneTimeDetail, shotLocationDetail].every(
      Boolean,
    )
  )
    cacheLife("leagueData");
  else cacheLife("liveScores");
  return { speedDetail, shotSpeedDetail, zoneTimeDetail, shotLocationDetail };
}

export async function fetchGoalieEdgeDeep(
  playerId: string,
): Promise<GoalieEdgeDeepPayload> {
  "use cache";

  if (!PLAYER_ID_REGEX.test(String(playerId))) {
    throw new NhlApiError("Invalid playerId.", 400);
  }

  const [fiveOnFiveDetail, shotLocationDetail, savePctgDetail] =
    await Promise.all([
      safeEdgeFetch<GoalieEdgeDeepPayload["fiveOnFiveDetail"]>(
        `${NHL_API_BASE}/edge/goalie-5v5-detail/${playerId}/now`,
      ),
      safeEdgeFetch<GoalieEdgeDeepPayload["shotLocationDetail"]>(
        `${NHL_API_BASE}/edge/goalie-shot-location-detail/${playerId}/now`,
      ),
      safeEdgeFetch<GoalieEdgeDeepPayload["savePctgDetail"]>(
        `${NHL_API_BASE}/edge/goalie-save-percentage-detail/${playerId}/now`,
      ),
    ]);

  if ([fiveOnFiveDetail, shotLocationDetail, savePctgDetail].every(Boolean))
    cacheLife("leagueData");
  else cacheLife("liveScores");
  return { fiveOnFiveDetail, shotLocationDetail, savePctgDetail };
}

export async function fetchTeamEdgeDeep(
  teamId: number,
): Promise<TeamEdgeDeepPayload | null> {
  "use cache";

  if (!Number.isInteger(teamId) || teamId <= 0) {
    cacheLife("leagueData");
    return null;
  }

  const [speedDetail, shotSpeedDetail, zoneTimeDetail, shotLocationDetail] =
    await Promise.all([
      safeEdgeFetch<TeamEdgeDeepPayload["speedDetail"]>(
        `${NHL_API_BASE}/edge/team-skating-speed-detail/${teamId}/now`,
      ),
      safeEdgeFetch<TeamEdgeDeepPayload["shotSpeedDetail"]>(
        `${NHL_API_BASE}/edge/team-shot-speed-detail/${teamId}/now`,
      ),
      safeEdgeFetch<TeamEdgeDeepPayload["zoneTimeDetail"]>(
        `${NHL_API_BASE}/edge/team-zone-time-details/${teamId}/now`,
      ),
      safeEdgeFetch<TeamEdgeDeepPayload["shotLocationDetail"]>(
        `${NHL_API_BASE}/edge/team-shot-location-detail/${teamId}/now`,
      ),
    ]);

  if (
    [speedDetail, shotSpeedDetail, zoneTimeDetail, shotLocationDetail].every(
      Boolean,
    )
  )
    cacheLife("leagueData");
  else cacheLife("liveScores");
  return { speedDetail, shotSpeedDetail, zoneTimeDetail, shotLocationDetail };
}
