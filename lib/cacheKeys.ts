/** Canonical route-param and query validation patterns shared across API routes & server fetchers. */
export const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const GAME_ID_REGEX = /^\d{10}$/;
export const PLAYER_ID_REGEX = /^\d{5,9}$/;
export const TEAM_ABBREV_REGEX = /^[A-Z]{3}$/;
export const SEASON_ID_REGEX = /^\d{8}$/;
export const MONTH_REGEX = /^\d{4}-(?:0[1-9]|1[0-2])$/;
export function isCalendarDate(value: string) {
  if (!DATE_REGEX.test(value)) return false;
  const day = new Date(value + "T00:00:00Z");
  return Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === value;
}

// A full day of margin keeps late games in North America on short caching.
export function isHistoricalDay(day: string) {
  return day < new Date(Date.now() - 86400000).toISOString().slice(0,10);
}

export const SCORES_API_PREFIX = "/api/scores";

export function scoresKey(date: string | null = null): string {
  return date
    ? `${SCORES_API_PREFIX}?date=${encodeURIComponent(date)}`
    : SCORES_API_PREFIX;
}

export function gameDetailsKey(gameId: string | number): string {
  return `/api/game/${gameId}`;
}

export function gameStoryKey(gameId: string | number): string {
  return `/api/game/${gameId}/story`;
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

export function playerEdgeDeepKey(
  playerId: string | number,
  position: "skater" | "goalie"
): string {
  return `/api/player/${playerId}/edge-deep?position=${position}`;
}

export function teamArchiveKey(
  abbrev: string,
  season: string,
  gameType: 2 | 3
): string {
  return `/api/teams/${abbrev}/archive?season=${season}&gameType=${gameType}`;
}

export function teamMonthScheduleKey(abbrev: string, month: string): string {
  return `/api/teams/${abbrev}/schedule?month=${encodeURIComponent(month)}`;
}

export function teamEdgeDeepKey(abbrev: string): string {
  return `/api/teams/${abbrev}/edge-deep`;
}

export const GLOSSARY_KEY = "/api/glossary";
export const SEARCH_INDEX_KEY = "/api/search";
