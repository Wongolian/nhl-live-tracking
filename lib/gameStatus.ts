/**
 * Default ordinal/extra period labels indexed by period number (`1..5`).
 * Note: Playoff multi-OT games use `periodDescriptor.number >= 5` with `periodType === "OT"`.
 */
export const PERIOD_NAMES: Record<number, string> = {
  1: "1st",
  2: "2nd",
  3: "3rd",
  4: "OT",
  5: "SO",
};

interface GameStatusLike {
  gameState?: string | null;
  period?: number | null;
  periodDescriptor?: {
    number?: number | null;
    periodType?: string | null;
  } | null;
  gameOutcome?: {
    lastPeriodType?: string | null;
  } | null;
  clock?: {
    timeRemaining?: string | null;
    running?: boolean | null;
    inIntermission?: boolean | null;
  } | null;
}

/** Returns true when a game has reached an official final state (`OFF` or `FINAL`). */
export function isGameFinished(
  gameOrState: GameStatusLike | string | null | undefined
): boolean {
  const state =
    typeof gameOrState === "string" ? gameOrState : gameOrState?.gameState;
  return state === "OFF" || state === "FINAL";
}

/** Returns true when a game is actively in play or in critical end-of-game state (`LIVE` or `CRIT`). */
export function isGameLive(
  gameOrState: GameStatusLike | string | null | undefined
): boolean {
  const state =
    typeof gameOrState === "string" ? gameOrState : gameOrState?.gameState;
  return state === "LIVE" || state === "CRIT";
}

/** Returns true when a game has not started yet (`PRE` or `FUT`). */
export function isGameUpcoming(
  gameOrState: GameStatusLike | string | null | undefined
): boolean {
  const state =
    typeof gameOrState === "string" ? gameOrState : gameOrState?.gameState;
  return state === "PRE" || state === "FUT";
}

export function areAllGamesFinished(
  games: readonly GameStatusLike[] = []
): boolean {
  return games.length > 0 && games.every((game) => isGameFinished(game));
}

/** Orders scoreboard cards: live games first (0), then upcoming (1), finished (2), other (3). */
export function getGameSortPriority(gameState?: string | null): number {
  if (isGameLive(gameState)) return 0;
  if (isGameUpcoming(gameState)) return 1;
  if (isGameFinished(gameState)) return 2;
  return 3;
}

/** Formats final status text, appending `/OT` or `/SO` for non-regulation outcomes. */
export function getFinalPeriodLabel(
  game: GameStatusLike | null | undefined
): string {
  const lastPeriodType =
    game?.gameOutcome?.lastPeriodType ?? game?.periodDescriptor?.periodType;
  return lastPeriodType && lastPeriodType !== "REG"
    ? `FINAL/${lastPeriodType}`
    : "FINAL";
}

/**
 * Formats an NHL period descriptor or period number into a concise or full heading label.
 * Checks `periodType` before `PERIOD_NAMES` so playoff multi-OT (e.g. number 5, periodType `"OT"`)
 * renders `"2OT"` rather than `"SO"`.
 */
export function formatPeriodLabel(
  periodDescriptor?: {
    number?: number | null;
    periodType?: string | null;
  } | null,
  fallbackNumber?: number | null,
  style: "short" | "long" = "short"
): string {
  const num = periodDescriptor?.number ?? fallbackNumber ?? 1;
  const type = periodDescriptor?.periodType;

  if (type === "SO") {
    return style === "long" ? "Shootout" : "SO";
  }

  if (type === "OT") {
    if (num > 4) return `${num - 3}OT`;
    return style === "long" ? "Overtime" : "OT";
  }

  if (!type && num >= 4) {
    if (num === 5) return style === "long" ? "Shootout" : "SO";
    if (num > 5) return `${num - 3}OT`;
    return style === "long" ? "Overtime" : "OT";
  }

  if (style === "long") {
    if (num === 1) return "1st Period";
    if (num === 2) return "2nd Period";
    if (num === 3) return "3rd Period";
    return `Period ${num}`;
  }

  return PERIOD_NAMES[num] ?? `P${num}`;
}

/** Returns a concise scoreboard/ticker clock label (`INT`, `14:22 2nd`, `FINAL/OT`), or `null` if upcoming. */
export function getGameStatusLabel(
  game: GameStatusLike | null | undefined
): string | null {
  if (!game) return null;

  if (isGameUpcoming(game)) {
    return null;
  }

  if (isGameFinished(game)) {
    return getFinalPeriodLabel(game);
  }

  const {
    timeRemaining,
    running: gameRunning,
    inIntermission,
  } = game.clock ?? {};
  const currentPeriod = game.period ?? game.periodDescriptor?.number;

  if (inIntermission) return "INT";

  if (currentPeriod == null && !game.periodDescriptor?.periodType) {
    return null;
  }

  const periodName = formatPeriodLabel(
    game.periodDescriptor,
    currentPeriod,
    "short"
  );

  if (!gameRunning && timeRemaining === "00:00") {
    if (currentPeriod === 1 || currentPeriod === 2) {
      return `END ${periodName}`;
    }
    return getFinalPeriodLabel(game);
  }

  return timeRemaining ? `${timeRemaining} ${periodName}` : periodName;
}
