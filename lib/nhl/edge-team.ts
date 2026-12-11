import { cacheLife } from "next/cache";
import { NHL_API_BASE } from "./client";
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

async function safeFetchJson<T>(url: string, fallback: T): Promise<T> {
  try {
    const res = await fetch(url);
    if (!res.ok) return fallback;
    const ct = res.headers.get("content-type") ?? "";
    if (!ct.includes("json")) return fallback;
    return (await res.json()) as T;
  } catch {
    return fallback;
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

  const data = await safeFetchJson<EdgeTeamDetail | null>(
    `${NHL_API_BASE}/edge/team-detail/${teamId}/now`,
    null
  );
  cacheLife("leagueData");
  return data;
}

export async function fetchEdgeTeamTop10Hub(): Promise<EdgeTeamTop10Hub> {
  "use cache";

  const [speedTop10, shotSpeedTop10, distanceTop10, zoneTimeTop10] =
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

  cacheLife("leagueData");
  return {
    speedTop10: Array.isArray(speedTop10) ? speedTop10 : [],
    shotSpeedTop10: Array.isArray(shotSpeedTop10) ? shotSpeedTop10 : [],
    distanceTop10: Array.isArray(distanceTop10) ? distanceTop10 : [],
    zoneTimeTop10: Array.isArray(zoneTimeTop10) ? zoneTimeTop10 : [],
  };
}
