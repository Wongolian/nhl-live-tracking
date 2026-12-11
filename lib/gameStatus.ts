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

export function isGameFinished(
  gameOrState: GameStatusLike | string | null | undefined
): boolean {
  const state =
    typeof gameOrState === "string" ? gameOrState : gameOrState?.gameState;
  return state === "OFF" || state === "FINAL";
}

export function isGameLive(
  gameOrState: GameStatusLike | string | null | undefined
): boolean {
  const state =
    typeof gameOrState === "string" ? gameOrState : gameOrState?.gameState;
  return state === "LIVE" || state === "CRIT";
}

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

export function getGameSortPriority(gameState?: string | null): number {
  if (isGameLive(gameState)) return 0;
  if (isGameUpcoming(gameState)) return 1;
  if (isGameFinished(gameState)) return 2;
  return 3;
}

export function getFinalPeriodLabel(
  game: GameStatusLike | null | undefined
): string {
  const lastPeriodType =
    game?.gameOutcome?.lastPeriodType ?? game?.periodDescriptor?.periodType;
  return lastPeriodType && lastPeriodType !== "REG"
    ? `FINAL/${lastPeriodType}`
    : "FINAL";
}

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

  const periodName =
    currentPeriod != null ? PERIOD_NAMES[currentPeriod] : undefined;
  if (!periodName) {
    return null;
  }

  if (!gameRunning && timeRemaining === "00:00") {
    if (currentPeriod === 1 || currentPeriod === 2) {
      return `END ${periodName}`;
    }
    return getFinalPeriodLabel(game);
  }

  return timeRemaining ? `${timeRemaining} ${periodName}` : periodName;
}
