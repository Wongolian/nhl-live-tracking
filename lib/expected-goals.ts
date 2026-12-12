import { parseSituationCode } from "@/lib/goal-replay-utils";
import type { NhlPlayEvent } from "@/lib/nhl";

export type GameFlowSituation = "all" | "5v5" | "special";

export interface ShotXgInput {
  xCoord: number;
  yCoord: number;
  shotType?: string | null;
  typeDescKey: string;
  isRebound?: boolean;
  isRush?: boolean;
  isPowerPlay?: boolean;
  isShortHanded?: boolean;
  isEmptyNet?: boolean;
}

const SHOT_TYPE_LOG_ODDS: Record<string, number> = {
  "tip-in": 0.42,
  deflected: 0.34,
  "wrap-around": 0.12,
  backhand: 0.08,
  snap: 0.06,
  wrist: 0.0,
  slap: -0.24,
  "bat": 0.25,
  "poke": 0.28,
  "cradle": 0.15,
};

/**
 * Computes distance (ft) and angle (degrees from center of net) to the attacked goal (x = ±89, y = 0).
 * Always measures to the closer net in the offensive half (x >= 0 -> 89, x < 0 -> -89).
 */
export function computeShotGeometry(
  rawX: number,
  rawY: number
): { distanceFt: number; angleDeg: number } {
  // Normalize shot into the attacking half (x >= 0 attacking x = 89)
  const ax = Math.abs(rawX);
  const dx = Math.max(0, 89 - ax);
  const dy = Math.abs(rawY);
  const distanceFt = Math.hypot(dx, dy);
  const angleRad = distanceFt > 0 ? Math.atan2(dy, dx) : 0;
  const angleDeg = (angleRad * 180) / Math.PI;
  return { distanceFt, angleDeg };
}

/**
 * Estimates single-shot Expected Goal probability (xG in [0.005, 0.92]) using a calibrated
 * NHL logistic model over shot distance, shot angle, shot type, rebounds, rushes, and strength state.
 * Blocked shots return 0 (standard unblocked / Fenwick xG convention).
 */
export function calculateShotExpectedGoal(input: ShotXgInput): number {
  if (input.typeDescKey === "blocked-shot") return 0;

  const { distanceFt, angleDeg } = computeShotGeometry(
    input.xCoord,
    input.yCoord
  );

  // Empty-net unblocked shots have a high conversion baseline
  if (input.isEmptyNet) {
    const enLogit = 1.65 - 0.022 * distanceFt - 0.015 * angleDeg;
    const enProb = 1 / (1 + Math.exp(-enLogit));
    return Math.max(0.08, Math.min(0.92, enProb));
  }

  const shotTypeKey = (input.shotType ?? "wrist").toLowerCase();
  const typeAdj = SHOT_TYPE_LOG_ODDS[shotTypeKey] ?? 0;

  // Calibrated baseline for NHL unblocked shot attempts (SOG + Missed + Goal):
  // ~10 ft straight-on wrist shot ≈ 0.24 xG; ~25 ft slot ≈ 0.11 xG; ~55 ft point slap ≈ 0.02 xG
  let logit =
    -0.55 -
    0.055 * distanceFt -
    0.016 * angleDeg +
    typeAdj;

  if (input.isRebound) logit += 0.65;
  if (input.isRush) logit += 0.32;
  if (input.isPowerPlay) logit += 0.22;
  if (input.isShortHanded) logit -= 0.05;
  if (input.typeDescKey === "missed-shot") logit -= 0.28;

  const prob = 1 / (1 + Math.exp(-logit));
  return Math.max(0.005, Math.min(0.85, prob));
}

/**
 * Classifies a play's strength state for the shooting team from NHL's 4-digit situationCode.
 */
export function classifyPlayStrength(
  play: NhlPlayEvent,
  awayTeamId: number
): {
  is5v5: boolean;
  isPowerPlay: boolean;
  isShortHanded: boolean;
  isEmptyNet: boolean;
} {
  const sit = parseSituationCode(play.situationCode);
  const isAway = play.details?.eventOwnerTeamId === awayTeamId;
  if (!sit) {
    return {
      is5v5: true,
      isPowerPlay: false,
      isShortHanded: false,
      isEmptyNet: false,
    };
  }

  const atkSkaters = isAway ? sit.awaySkaters : sit.homeSkaters;
  const defSkaters = isAway ? sit.homeSkaters : sit.awaySkaters;
  const defGoalies = isAway ? sit.homeGoalies : sit.awayGoalies;

  return {
    is5v5: atkSkaters === 5 && defSkaters === 5 && defGoalies === 1,
    isPowerPlay: atkSkaters > defSkaters,
    isShortHanded: atkSkaters < defSkaters,
    isEmptyNet: defGoalies === 0,
  };
}

export function matchesFlowSituation(
  strength: ReturnType<typeof classifyPlayStrength>,
  filter: GameFlowSituation
): boolean {
  if (filter === "all") return true;
  if (filter === "5v5") return strength.is5v5;
  return strength.isPowerPlay || strength.isShortHanded;
}
