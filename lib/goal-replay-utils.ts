export interface ParsedSituationCode {
  awayGoalies: number;
  awaySkaters: number;
  homeSkaters: number;
  homeGoalies: number;
}

/**
 * Parses an NHL 4-digit situationCode string:
 * [awayGoalies][awaySkaters][homeSkaters][homeGoalies]
 * e.g. "1551" -> 5v5 with both goalies, "0651" -> away 6v5 pulled goalie.
 */
export function parseSituationCode(
  code?: string | null
): ParsedSituationCode | null {
  if (!code || !/^\d{4}$/.test(code)) return null;
  return {
    awayGoalies: Number(code[0]),
    awaySkaters: Number(code[1]),
    homeSkaters: Number(code[2]),
    homeGoalies: Number(code[3]),
  };
}

/**
 * Determines whether a shift [startSec, endSec] was actively on the ice at the exact goal second.
 * Post-goal faceoff shifts begin at `startSec === goalSec` and MUST be excluded.
 */
export function isShiftOnIceAtGoal(
  startSec: number,
  endSec: number,
  goalSec: number
): boolean {
  if (goalSec === 0) return startSec === 0 && endSec >= 0;
  return startSec < goalSec && goalSec <= endSec;
}

/**
 * Normalizes raw NHL rink coordinates (x in [-100, 100], y in [-42.5, 42.5])
 * into SVG space (x in [0, 200], y in [0, 85]) so the scoring team always attacks right (x = 189).
 */
export function normalizeRinkCoordinates(
  rawX: number,
  rawY: number,
  shouldFlip: boolean
): { x: number; y: number } {
  const nx = shouldFlip ? -rawX : rawX;
  const ny = shouldFlip ? -rawY : rawY;
  return {
    x: Math.max(8, Math.min(194, nx + 100)),
    y: Math.max(6, Math.min(79, 42.5 - ny)),
  };
}
