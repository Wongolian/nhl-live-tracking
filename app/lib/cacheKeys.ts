export const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const GAME_ID_REGEX = /^\d{10}$/;

export const SCORES_API_PREFIX = "/api/scores";

export function scoresKey(date: string | null = null): string {
  return date
    ? `${SCORES_API_PREFIX}?date=${encodeURIComponent(date)}`
    : SCORES_API_PREFIX;
}

export function gameDetailsKey(gameId: string | number): string {
  return `/api/game/${gameId}`;
}
