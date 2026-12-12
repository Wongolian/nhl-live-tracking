import { getGoalTeamAbbrev } from "@/lib/game-helpers";
import { isGameFinished } from "@/lib/gameStatus";
import type { NhlLandingResponse } from "@/lib/nhl";

export interface PlayerGameSpecialStats {
  ppg: number;
  ppa: number;
  ppp: number;
  shg: number;
  sha: number;
  gwg: number;
}

function getOrCreateEntry(
  map: Map<number, PlayerGameSpecialStats>,
  playerId: number
): PlayerGameSpecialStats {
  let entry = map.get(playerId);
  if (!entry) {
    entry = { ppg: 0, ppa: 0, ppp: 0, shg: 0, sha: 0, gwg: 0 };
    map.set(playerId, entry);
  }
  return entry;
}

/**
 * Derives per-player special teams scoring (PPG, PPA, PPP, SHG, SHA) and Game-Winning Goal (GWG)
 * directly from a game's landing scoring summary. Shootout blocks are excluded.
 */
export function deriveSpecialTeamsAndGwg(
  landing: NhlLandingResponse | null | undefined,
  awayScore?: number | null,
  homeScore?: number | null
): Map<number, PlayerGameSpecialStats> {
  const map = new Map<number, PlayerGameSpecialStats>();
  const periods = landing?.summary?.scoring ?? [];
  if (periods.length === 0) return map;

  const away = awayScore ?? landing?.awayTeam?.score ?? 0;
  const home = homeScore ?? landing?.homeTeam?.score ?? 0;
  const canAwardGwg =
    isGameFinished(landing?.gameState) &&
    landing?.gameOutcome?.lastPeriodType !== "SO" &&
    away !== home;

  const winningAbbrev = canAwardGwg
    ? (away > home
        ? landing?.awayTeam?.abbrev
        : landing?.homeTeam?.abbrev
      )?.toUpperCase()
    : undefined;
  const targetGoalNum = canAwardGwg ? Math.min(away, home) + 1 : -1;
  let winningGoalCount = 0;

  for (const periodBlock of periods) {
    if (periodBlock.periodDescriptor?.periodType === "SO") continue;

    for (const g of periodBlock.goals ?? []) {
      const strength = (g.strength ?? "").toLowerCase();

      if (strength === "pp") {
        if (typeof g.playerId === "number") {
          const scorer = getOrCreateEntry(map, g.playerId);
          scorer.ppg += 1;
          scorer.ppp += 1;
        }
        for (const a of g.assists ?? []) {
          if (typeof a.playerId === "number") {
            const assister = getOrCreateEntry(map, a.playerId);
            assister.ppa += 1;
            assister.ppp += 1;
          }
        }
      } else if (strength === "sh") {
        if (typeof g.playerId === "number") {
          const scorer = getOrCreateEntry(map, g.playerId);
          scorer.shg += 1;
        }
        for (const a of g.assists ?? []) {
          if (typeof a.playerId === "number") {
            const assister = getOrCreateEntry(map, a.playerId);
            assister.sha += 1;
          }
        }
      }

      if (winningAbbrev && getGoalTeamAbbrev(g) === winningAbbrev) {
        winningGoalCount += 1;
        if (
          winningGoalCount === targetGoalNum &&
          typeof g.playerId === "number"
        ) {
          const scorer = getOrCreateEntry(map, g.playerId);
          scorer.gwg = 1;
        }
      }
    }
  }

  return map;
}

/**
 * Standard ESPN Fantasy Hockey default point weights (used as fallback when
 * no ESPN league is synced yet). Keys match ESPN FHL stat IDs.
 */
export const DEFAULT_FANTASY_WEIGHTS: Record<string, number> = {
  "13": 2, // G
  "14": 1, // A
  "38": 0.5, // PPP
  "20": 0.5, // SHG
  "21": 0.5, // SHA
  "29": 0.1, // SOG
  "31": 0.1, // HIT
  "32": 0.5, // BLK
  "1": 4, // W
  "4": -2, // GA
  "6": 0.2, // SV
  "7": 3, // SO
  "9": 1, // OTL
};

export interface LiveSkaterStatLine {
  goals: number;
  assists: number;
  points: number;
  plusMinus: number;
  ppp: number;
  ppg: number;
  shg: number;
  sha: number;
  gwg: number;
  sog: number;
  hits: number;
  blockedShots: number;
  pim: number;
}

export interface LiveGoalieStatLine {
  saves: number;
  shotsAgainst: number;
  goalsAgainst: number;
  decision?: string | null;
}

/**
 * Calculates live fantasy points for a skater's tonight stat line using
 * ESPN FHL stat-ID point weights (including HAT >= 3 goals & DEF points).
 */
export function calculateSkaterFantasyPoints(
  s: LiveSkaterStatLine,
  position: string | undefined,
  weights: Record<string, number>
): number {
  let pts = 0;
  const add = (statId: string, val: number) => {
    const w = weights[statId];
    if (w && val) pts += val * w;
  };

  add("13", s.goals);
  add("14", s.assists);
  add("15", s.plusMinus);
  add("16", s.points);
  add("17", s.pim);
  add("18", s.ppg);
  add("19", Math.max(0, s.ppp - s.ppg));
  add("20", s.shg);
  add("21", s.sha);
  add("22", s.gwg);
  if (s.goals >= 3) add("28", Math.floor(s.goals / 3));
  add("29", s.sog);
  add("31", s.hits);
  add("32", s.blockedShots);
  if (position === "D") add("33", s.points);
  add("38", s.ppp);
  add("39", s.shg + s.sha);

  return Math.round(pts * 10) / 10;
}

/**
 * Calculates live fantasy points for a goalie's tonight stat line using
 * ESPN FHL stat-ID point weights.
 */
export function calculateGoalieFantasyPoints(
  g: LiveGoalieStatLine,
  weights: Record<string, number>
): number {
  let pts = 0;
  const add = (statId: string, val: number) => {
    const w = weights[statId];
    if (w && val) pts += val * w;
  };

  const dec = (g.decision ?? "").toUpperCase();
  if (dec === "W") add("1", 1);
  if (dec === "L") add("2", 1);
  if (dec === "O" || dec === "OTL") add("9", 1);
  if (dec === "W" && g.goalsAgainst === 0 && g.shotsAgainst > 0) add("7", 1);

  add("3", g.shotsAgainst);
  add("4", g.goalsAgainst);
  add("6", g.saves);

  return Math.round(pts * 10) / 10;
}
