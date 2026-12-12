import { cacheLife } from "next/cache";
import { fetchWithTimeout, NHL_API_BASE } from "./client";
import type { NhlLocalizedString } from "./types";

export interface EdgeTeamMeasurement {
  imperial?: number;
  metric?: number;
  value?: number;
  rank?: number;
  leagueAvg?: {
    imperial?: number;
    metric?: number;
    value?: number;
  };
  overlay?: {
    player?: {
      firstName?: NhlLocalizedString;
      lastName?: NhlLocalizedString;
    };
    gameDate?: string;
    awayTeam?: { abbrev?: string; score?: number };
    homeTeam?: { abbrev?: string; score?: number };
    timeInPeriod?: string;
  };
}

export interface EdgeTeamShotLocation {
  locationCode: string;
  shots?: number;
  shotsRank?: number;
  shotsLeagueAvg?: number;
  goals?: number;
  goalsRank?: number;
  goalsLeagueAvg?: number;
  shootingPctg?: number;
  shootingPctgRank?: number;
  shootingPctgLeagueAvg?: number;
}

export interface EdgeTeamDetail {
  team?: {
    id?: number;
    abbrev?: string;
    commonName?: NhlLocalizedString;
    placeNameWithPreposition?: NhlLocalizedString;
    conference?: string;
    division?: string;
    wins?: number;
    losses?: number;
    otLosses?: number;
    points?: number;
  };
  shotSpeed?: {
    shotAttemptsOver90?: EdgeTeamMeasurement;
    topShotSpeed?: EdgeTeamMeasurement;
  };
  skatingSpeed?: {
    burstsOver22?: EdgeTeamMeasurement;
    burstsOver20?: EdgeTeamMeasurement;
    speedMax?: EdgeTeamMeasurement;
  };
  distanceSkated?: {
    total?: EdgeTeamMeasurement;
  };
  zoneTimeDetails?: {
    offensiveZonePctg?: number;
    offensiveZoneRank?: number;
    offensiveZoneLeagueAvg?: number;
    offensiveZoneEvPctg?: number;
    offensiveZoneEvRank?: number;
    offensiveZoneEvLeagueAvg?: number;
    neutralZonePctg?: number;
    neutralZoneRank?: number;
    neutralZoneLeagueAvg?: number;
    defensiveZonePctg?: number;
    defensiveZoneRank?: number;
    defensiveZoneLeagueAvg?: number;
  };
  sogSummary?: EdgeTeamShotLocation[];
}

export interface EdgeTopTeamRef {
  id?: number;
  abbrev: string;
  commonName?: NhlLocalizedString;
  placeNameWithPreposition?: NhlLocalizedString;
  teamLogo?: { light?: string; dark?: string };
}

export interface EdgeTeamSpeedTopRow {
  team: EdgeTopTeamRef;
  maxSkatingSpeed?: EdgeTeamMeasurement;
  burstsOver22?: number;
  bursts20To22?: number;
}

export interface EdgeTeamShotSpeedTopRow {
  team: EdgeTopTeamRef;
  hardestShot?: EdgeTeamMeasurement;
  shotAttemptsOver100?: number;
  shotAttempts90To100?: number;
}

export interface EdgeTeamDistanceTopRow {
  team: EdgeTopTeamRef;
  distanceTotal?: EdgeTeamMeasurement;
  distancePer60?: EdgeTeamMeasurement;
}

export interface EdgeTeamZoneTopRow {
  team: EdgeTopTeamRef;
  offensiveZoneTime?: number;
  neutralZoneTime?: number;
  defensiveZoneTime?: number;
}

export interface EdgeTeamTop10Hub {
  speedTop10: EdgeTeamSpeedTopRow[];
  shotSpeedTop10: EdgeTeamShotSpeedTopRow[];
  distanceTop10: EdgeTeamDistanceTopRow[];
  zoneTimeTop10: EdgeTeamZoneTopRow[];
}

async function safeFetchJson<T>(
  url: string,
  fallback: T
): Promise<{ data: T; ok: boolean }> {
  try {
    const res = await fetchWithTimeout(url);
    if (!res.ok) return { data: fallback, ok: false };
    const ct = res.headers.get("content-type") ?? "";
    if (!ct.includes("json")) return { data: fallback, ok: false };
    return { data: (await res.json()) as T, ok: true };
  } catch {
    return { data: fallback, ok: false };
  }
}

export async function fetchEdgeTeamDetail(
  teamId: number
): Promise<EdgeTeamDetail | null> {
  "use cache";
  if (!Number.isInteger(teamId) || teamId <= 0) {
    cacheLife("leagueData");
    return null;
  }

  const { data, ok } = await safeFetchJson<EdgeTeamDetail | null>(
    `${NHL_API_BASE}/edge/team-detail/${teamId}/now`,
    null
  );
  if (ok) {
    cacheLife("leagueData");
  } else {
    cacheLife("liveScores");
  }
  return data;
}

export async function fetchEdgeTeamTop10Hub(): Promise<EdgeTeamTop10Hub> {
  "use cache";

  const [speedRes, shotSpeedRes, distanceRes, zoneTimeRes] =
    await Promise.all([
      safeFetchJson<EdgeTeamSpeedTopRow[]>(
        `${NHL_API_BASE}/edge/team-skating-speed-top-10/all/max/now`,
        []
      ),
      safeFetchJson<EdgeTeamShotSpeedTopRow[]>(
        `${NHL_API_BASE}/edge/team-shot-speed-top-10/all/max/now`,
        []
      ),
      safeFetchJson<EdgeTeamDistanceTopRow[]>(
        `${NHL_API_BASE}/edge/team-skating-distance-top-10/all/all/total/now`,
        []
      ),
      safeFetchJson<EdgeTeamZoneTopRow[]>(
        `${NHL_API_BASE}/edge/team-zone-time-top-10/all/offensive/now`,
        []
      ),
    ]);

  const anyFailed =
    !speedRes.ok || !shotSpeedRes.ok || !distanceRes.ok || !zoneTimeRes.ok;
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
  };
}
