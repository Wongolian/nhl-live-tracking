export const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const GAME_ID_REGEX = /^\d{10}$/;
export const PLAYER_ID_REGEX = /^\d{5,9}$/;
export const TEAM_ABBREV_REGEX = /^[A-Z]{3}$/;

export const SCORES_API_PREFIX = "/api/scores";

export function scoresKey(date: string | null = null): string {
  return date
    ? `${SCORES_API_PREFIX}?date=${encodeURIComponent(date)}`
    : SCORES_API_PREFIX;
}

export function gameDetailsKey(gameId: string | number): string {
  return `/api/game/${gameId}`;
}

export function playByPlayKey(gameId: string | number): string {
  return `/api/game/${gameId}/play-by-play`;
}

export function shiftsKey(gameId: string | number): string {
  return `/api/game/${gameId}/shifts`;
}

export function standingsKey(date: string | null = null): string {
  return date
    ? `/api/standings?date=${encodeURIComponent(date)}`
    : "/api/standings";
}

export function playerAdvancedKey(
  playerId: string | number,
  gameType: 2 | 3 = 2
): string {
  return `/api/player/${playerId}/advanced?gameType=${gameType}`;
}

export const SEARCH_INDEX_KEY = "/api/search";
