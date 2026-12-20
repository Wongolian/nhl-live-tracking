import { cacheLife } from "next/cache";
import {
  MONTH_REGEX,
  SEASON_ID_REGEX,
  TEAM_ABBREV_REGEX,
} from "@/lib/cacheKeys";
import { fetchWithTimeout, NHL_API_BASE, NhlApiError } from "./client";
import type {
  NhlClubRosterResponse,
  NhlClubScheduleResponse,
  NhlClubStatsResponse,
  NhlScheduleGame,
} from "./types";

export interface NhlClubStatsSeasonEntry {
  season: number;
  gameTypes: number[];
}

export interface NhlClubScheduleMonthResponse {
  previousMonth?: string;
  currentMonth?: string;
  nextMonth?: string;
  games: NhlScheduleGame[];
}

function normalizeAbbrev(abbrev: string): string {
  const code = String(abbrev).trim().toUpperCase();
  if (!TEAM_ABBREV_REGEX.test(code)) {
    throw new NhlApiError("Invalid team abbreviation.", 400);
  }
  return code;
}

export async function fetchNhlClubStats(
  abbrev: string
): Promise<NhlClubStatsResponse | null> {
  "use cache";

  const code = normalizeAbbrev(abbrev);
  const res = await fetchWithTimeout(`${NHL_API_BASE}/club-stats/${code}/now`);
  if (res.status === 404) {
    cacheLife("leagueData");
    return null;
  }
  if (!res.ok) {
    throw new NhlApiError("Failed to fetch club stats upstream", res.status);
  }

  cacheLife("leagueData");
  return (await res.json()) as NhlClubStatsResponse;
}

export async function fetchNhlClubRoster(
  abbrev: string
): Promise<NhlClubRosterResponse | null> {
  "use cache";

  const code = normalizeAbbrev(abbrev);
  const res = await fetchWithTimeout(`${NHL_API_BASE}/roster/${code}/current`);
  if (res.status === 404) {
    cacheLife("leagueData");
    return null;
  }
  if (!res.ok) {
    throw new NhlApiError("Failed to fetch club roster upstream", res.status);
  }

  cacheLife("leagueData");
  return (await res.json()) as NhlClubRosterResponse;
}

export async function fetchNhlClubSchedule(
  abbrev: string
): Promise<NhlClubScheduleResponse | null> {
  "use cache";

  const code = normalizeAbbrev(abbrev);
  const res = await fetchWithTimeout(
    `${NHL_API_BASE}/club-schedule-season/${code}/now`
  );
  if (res.status === 404) {
    cacheLife("leagueData");
    return null;
  }
  if (!res.ok) {
    throw new NhlApiError("Failed to fetch club schedule upstream", res.status);
  }

  cacheLife("leagueData");
  return (await res.json()) as NhlClubScheduleResponse;
}

export async function fetchNhlClubStatsSeasons(
  abbrev: string
): Promise<NhlClubStatsSeasonEntry[]> {
  "use cache";

  const code = normalizeAbbrev(abbrev);
  try {
    const res = await fetchWithTimeout(
      `${NHL_API_BASE}/club-stats-season/${code}`
    );
    if (!res.ok) {
      cacheLife("leagueData");
      return [];
    }
    cacheLife("leagueData");
    const data = (await res.json()) as NhlClubStatsSeasonEntry[];
    return Array.isArray(data) ? data : [];
  } catch {
    cacheLife("leagueData");
    return [];
  }
}

export async function fetchNhlClubStatsBySeason(
  abbrev: string,
  season: string,
  gameType: 2 | 3
): Promise<NhlClubStatsResponse | null> {
  "use cache";

  const code = normalizeAbbrev(abbrev);
  if (!SEASON_ID_REGEX.test(season)) {
    throw new NhlApiError("Invalid season format. Expected YYYYYYYY.", 400);
  }
  const res = await fetchWithTimeout(
    `${NHL_API_BASE}/club-stats/${code}/${season}/${gameType}`
  );
  if (!res.ok) {
    cacheLife("liveScores");
    if (res.status === 404) return null;
    throw new NhlApiError("Club feed unavailable", res.status >= 500 ? 502 : res.status);
  }
  cacheLife("leagueData");
  return (await res.json()) as NhlClubStatsResponse;
}

export async function fetchNhlClubRosterBySeason(
  abbrev: string,
  season: string
): Promise<NhlClubRosterResponse | null> {
  "use cache";

  const code = normalizeAbbrev(abbrev);
  if (!SEASON_ID_REGEX.test(season)) {
    throw new NhlApiError("Invalid season format. Expected YYYYYYYY.", 400);
  }
  const res = await fetchWithTimeout(
    `${NHL_API_BASE}/roster/${code}/${season}`
  );
  if (!res.ok) {
    cacheLife("liveScores");
    if (res.status === 404) return null;
    throw new NhlApiError("Club feed unavailable", res.status >= 500 ? 502 : res.status);
  }
  cacheLife("leagueData");
  return (await res.json()) as NhlClubRosterResponse;
}

export async function fetchNhlClubScheduleMonth(
  abbrev: string,
  month: string
): Promise<NhlClubScheduleMonthResponse | null> {
  "use cache";

  const code = normalizeAbbrev(abbrev);
  const cleanMonth = month.trim();
  if (cleanMonth !== "now" && !MONTH_REGEX.test(cleanMonth)) {
    throw new NhlApiError(
      "Invalid month format. Expected 'now' or YYYY-MM.",
      400
    );
  }

  const res = await fetchWithTimeout(
    `${NHL_API_BASE}/club-schedule/${code}/month/${cleanMonth}`
  );
  if (!res.ok) {
    cacheLife("liveScores");
    if (res.status === 404) return null;
    throw new NhlApiError("Club feed unavailable", res.status >= 500 ? 502 : res.status);
  }
  cacheLife("leagueData");
  return (await res.json()) as NhlClubScheduleMonthResponse;
}
