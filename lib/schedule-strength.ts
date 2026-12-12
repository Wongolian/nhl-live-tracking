import type { NhlScheduleGame, NhlStandingsTeam } from "@/lib/nhl";

export const NHL_REGULAR_SEASON_GAMES = 84;

/**
 * Returns the current NHL season ID (e.g. 20262027 from Sept 2026 through Aug 2027).
 */
export function getCurrentNhlSeasonId(now: Date = new Date()): number {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1; // 1..12
  const startYear = month >= 9 ? year : year - 1;
  return startYear * 10000 + (startYear + 1);
}

/**
 * Returns the default Stanley Cup Playoff bracket year:
 * April–December defaults to the current calendar year; Jan–March defaults to the prior year.
 */
export function getDefaultPlayoffYear(now: Date = new Date()): number {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1; // 1..12
  return month >= 4 ? year : year - 1;
}

/**
 * Returns the 4-digit ESPN Fantasy Hockey season year matching the current NHL season
 * (e.g. `2027` for the `20262027` NHL season).
 */
export function getDefaultEspnSeasonYear(now: Date = new Date()): number {
  return getCurrentNhlSeasonId(now) % 10000;
}

/**
 * Determines whether an 84-game season pace projection should be shown for a player's
 * featured stats (must be active, in the current regular season, with 0 < GP < 84).
 */
export function shouldShowPlayerPace(
  isActive: boolean | undefined,
  featuredSeason: number | undefined,
  gamesPlayed: number | null | undefined,
  now: Date = new Date()
): boolean {
  if (isActive === false) return false;
  if (
    gamesPlayed == null ||
    gamesPlayed <= 0 ||
    gamesPlayed >= NHL_REGULAR_SEASON_GAMES
  ) {
    return false;
  }
  if (featuredSeason != null && featuredSeason !== getCurrentNhlSeasonId(now)) {
    return false;
  }
  return true;
}

export interface RemainingScheduleSummary {
  remainingGames: number;
  remainingHome: number;
  remainingAway: number;
  backToBacks: number;
  avgOppPointsPct: number | null;
  gamesVsPlayoffPace: number;
  sosTier: "Tough" | "Average" | "Favorable" | null;
}

/**
 * Projects any counting stat (points, goals, assists, wins, etc.) across an
 * 84-game NHL regular season.
 */
export function projectSeasonPace(
  value: number | null | undefined,
  gamesPlayed: number | null | undefined,
  seasonGames = NHL_REGULAR_SEASON_GAMES
): number | null {
  if (
    value == null ||
    gamesPlayed == null ||
    gamesPlayed <= 0 ||
    Number.isNaN(value) ||
    Number.isNaN(gamesPlayed)
  ) {
    return null;
  }
  return Math.round((value / gamesPlayed) * seasonGames);
}

/**
 * Projects a team's points across an 84-game regular season.
 */
export function calculatePointsPace(
  points: number | null | undefined,
  gamesPlayed: number | null | undefined,
  seasonGames = NHL_REGULAR_SEASON_GAMES
): number | null {
  return projectSeasonPace(points, gamesPlayed, seasonGames);
}

/**
 * Counts how many remaining regular-season games occur on consecutive calendar days.
 */
export function countBackToBacks(dates: string[]): number {
  const uniqueSorted = Array.from(new Set(dates.filter(Boolean))).sort();
  let count = 0;
  for (let i = 1; i < uniqueSorted.length; i++) {
    const prev = Date.parse(`${uniqueSorted[i - 1]}T00:00:00Z`);
    const curr = Date.parse(`${uniqueSorted[i]}T00:00:00Z`);
    if (!Number.isNaN(prev) && !Number.isNaN(curr)) {
      const diffDays = Math.round((curr - prev) / 86_400_000);
      if (diffDays === 1) count += 1;
    }
  }
  return count;
}

/**
 * Summarizes a club's remaining regular-season schedule difficulty (SOS),
 * home/away split, and back-to-backs using current league standings.
 */
export function calculateRemainingScheduleStrength(
  teamAbbrev: string,
  games: NhlScheduleGame[],
  standings: NhlStandingsTeam[]
): RemainingScheduleSummary {
  const upperTeam = teamAbbrev.toUpperCase();
  const ptPctByTeam = new Map<string, number>();

  for (const s of standings) {
    const code = s.teamAbbrev.default?.toUpperCase();
    if (!code) continue;
    const pct =
      typeof s.pointPctg === "number"
        ? s.pointPctg
        : s.gamesPlayed > 0
          ? s.points / (s.gamesPlayed * 2)
          : 0.5;
    ptPctByTeam.set(code, pct);
  }

  const remaining = games.filter((g) => {
    if (g.gameType !== 2) return false;
    const st = (g.gameState ?? "").toUpperCase();
    return st !== "FINAL" && st !== "OFF";
  });

  let remainingHome = 0;
  let remainingAway = 0;
  let oppPctSum = 0;
  let oppPctCount = 0;
  let gamesVsPlayoffPace = 0;
  const remainingDates: string[] = [];

  for (const g of remaining) {
    if (g.gameDate) remainingDates.push(g.gameDate);
    const home = g.homeTeam.abbrev.toUpperCase();
    const away = g.awayTeam.abbrev.toUpperCase();
    const isHome = home === upperTeam;
    if (isHome) remainingHome += 1;
    else remainingAway += 1;

    const opp = isHome ? away : home;
    const oppPct = ptPctByTeam.get(opp);
    if (oppPct != null) {
      oppPctSum += oppPct;
      oppPctCount += 1;
      if (oppPct >= 0.575) gamesVsPlayoffPace += 1;
    }
  }

  const avgOppPointsPct = oppPctCount > 0 ? oppPctSum / oppPctCount : null;
  let sosTier: RemainingScheduleSummary["sosTier"] = null;
  if (avgOppPointsPct != null) {
    if (avgOppPointsPct >= 0.575) sosTier = "Tough";
    else if (avgOppPointsPct <= 0.535) sosTier = "Favorable";
    else sosTier = "Average";
  }

  return {
    remainingGames: remaining.length,
    remainingHome,
    remainingAway,
    backToBacks: countBackToBacks(remainingDates),
    avgOppPointsPct,
    gamesVsPlayoffPace,
    sosTier,
  };
}
