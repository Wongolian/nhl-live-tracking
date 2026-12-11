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
