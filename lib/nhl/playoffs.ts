import { cacheLife } from "next/cache";
import { getDefaultPlayoffYear } from "@/lib/schedule-strength";
import { fetchWithTimeout, NHL_API_BASE, NhlApiError } from "./client";
import type { NhlLocalizedString } from "./types";

export interface NhlPlayoffTeam {
  id: number;
  abbrev: string;
  name?: NhlLocalizedString;
  commonName?: NhlLocalizedString;
  placeName?: NhlLocalizedString;
  logo?: string;
  darkLogo?: string;
  record?: string;
}

export interface NhlPlayoffSeries {
  seriesUrl?: string;
  seriesTitle?: string;
  seriesAbbrev?: string;
  seriesLetter: string;
  playoffRound: number;
  topSeedRank?: number;
  topSeedRankAbbrev?: string;
  topSeedWins?: number;
  bottomSeedRank?: number;
  bottomSeedRankAbbrev?: string;
  bottomSeedWins?: number;
  winningTeamId?: number;
  losingTeamId?: number;
  topSeedTeam?: NhlPlayoffTeam;
  bottomSeedTeam?: NhlPlayoffTeam;
}

export interface NhlPlayoffBracketResponse {
  bracketLogo?: string;
  bracketLogoFr?: string;
  series: NhlPlayoffSeries[];
}

export interface NhlPlayoffSeriesGameTeam {
  id?: number;
  abbrev: string;
  commonName?: NhlLocalizedString;
  placeName?: NhlLocalizedString;
  score?: number;
}

export interface NhlPlayoffSeriesGame {
  id: number;
  season?: number;
  gameType?: number;
  gameNumber: number;
  ifNecessary?: boolean;
  venue?: NhlLocalizedString;
  startTimeUTC?: string;
  gameState?: string;
  awayTeam: NhlPlayoffSeriesGameTeam;
  homeTeam: NhlPlayoffSeriesGameTeam;
  periodDescriptor?: {
    number?: number;
    periodType?: string;
  };
  seriesStatus?: {
    topSeedWins?: number;
    bottomSeedWins?: number;
  };
  gameOutcome?: {
    lastPeriodType?: string;
  };
}

export interface NhlPlayoffSeriesScheduleResponse {
  round?: number;
  roundAbbrev?: string;
  roundLabel?: string;
  seriesLetter: string;
  neededToWin?: number;
  length?: number;
  topSeedTeam?: NhlPlayoffTeam & { seed?: number; wins?: number };
  bottomSeedTeam?: NhlPlayoffTeam & { seed?: number; wins?: number };
  games: NhlPlayoffSeriesGame[];
}

export function isValidPlayoffYear(year: number): boolean {
  return Number.isInteger(year) && year >= 2015 && year <= 2030;
}

export function isValidSeriesLetter(letter: string): boolean {
  return /^[a-o]$/i.test(letter.trim());
}

export async function fetchNhlPlayoffBracket(
  year: number
): Promise<NhlPlayoffBracketResponse> {
  "use cache";

  if (!isValidPlayoffYear(year)) {
    throw new NhlApiError("Invalid playoff year.", 400);
  }

  const res = await fetchWithTimeout(`${NHL_API_BASE}/playoff-bracket/${year}`);
  if (!res.ok) {
    throw new NhlApiError(
      `Failed to fetch ${year} playoff bracket upstream`,
      res.status
    );
  }

  cacheLife("leagueData");
  const json = (await res.json()) as Partial<NhlPlayoffBracketResponse>;
  return {
    bracketLogo: json.bracketLogo,
    bracketLogoFr: json.bracketLogoFr,
    series: Array.isArray(json.series) ? json.series : [],
  };
}

export async function fetchNhlPlayoffSeriesSchedule(
  year: number,
  letter: string
): Promise<NhlPlayoffSeriesScheduleResponse> {
  "use cache";

  if (!isValidPlayoffYear(year)) {
    throw new NhlApiError("Invalid playoff year.", 400);
  }
  const cleanLetter = letter.trim().toLowerCase();
  if (!isValidSeriesLetter(cleanLetter)) {
    throw new NhlApiError("Invalid playoff series letter.", 400);
  }

  const season = `${year - 1}${year}`;
  const res = await fetchWithTimeout(
    `${NHL_API_BASE}/schedule/playoff-series/${season}/${cleanLetter}`
  );
  if (!res.ok) {
    throw new NhlApiError(
      `Failed to fetch series ${cleanLetter.toUpperCase()} schedule upstream`,
      res.status
    );
  }

  cacheLife("leagueData");
  const json = (await res.json()) as Partial<NhlPlayoffSeriesScheduleResponse>;
  return {
    round: json.round,
    roundAbbrev: json.roundAbbrev,
    roundLabel: json.roundLabel,
    seriesLetter: json.seriesLetter ?? cleanLetter.toUpperCase(),
    neededToWin: json.neededToWin ?? 4,
    length: json.length,
    topSeedTeam: json.topSeedTeam,
    bottomSeedTeam: json.bottomSeedTeam,
    games: Array.isArray(json.games) ? json.games : [],
  };
}

/**
 * Resolves the default Stanley Cup Playoff year inside `"use cache"` so `/playoffs`
 * stays compatible with Next.js `cacheComponents` prerendering.
 */
export async function fetchDefaultPlayoffBracket(): Promise<{
  year: number;
  data: NhlPlayoffBracketResponse | null;
}> {
  "use cache";
  const year = getDefaultPlayoffYear();
  try {
    const data = await fetchNhlPlayoffBracket(year);
    cacheLife("leagueData");
    return { year, data };
  } catch {
    cacheLife("liveScores");
    return { year, data: null };
  }
}
