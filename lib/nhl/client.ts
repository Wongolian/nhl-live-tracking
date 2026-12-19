/** Base URL for real-time NHL gamecenter, scoreboard, club, player, and EDGE endpoints. */
export const NHL_API_BASE = "https://api-web.nhle.com/v1";
/** Base URL for tabular NHL Stats REST endpoints (historical splits, possession, per-60 rates). */
export const NHL_STATS_REST_BASE = "https://api.nhle.com/stats/rest/en";
export const NHL_SCORE_BASE = `${NHL_API_BASE}/score`;
export const NHL_GAMECENTER_BASE = `${NHL_API_BASE}/gamecenter`;

/** Short-lived HTTP cache headers for API routes serving live or imminent games. */
export const LIVE_CACHE_CONTROL =
  "public, max-age=5, s-maxage=15, stale-while-revalidate=30";
/** Long-lived HTTP cache headers for finished games whose boxscore/PBP data is immutable. */
export const COMPLETED_CACHE_CONTROL =
  "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400";

/** Typed error surfaced by server NHL API helpers with an HTTP status code for Route Handlers. */
export class NhlApiError extends Error {
  status: number;
  retryAfter: number;

  constructor(message: string, status = 502, retryAfter = 0) {
    super(message);
    this.name = "NhlApiError";
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

/**
 * Wraps `fetch` with a default timeout (`10_000 ms`) via `AbortSignal.timeout`
 * so stalled upstream API calls fail fast instead of hanging Next.js route workers.
 */
export function fetchWithTimeout(
  input: string | URL,
  init: RequestInit = {},
  timeoutMs = 10_000
): Promise<Response> {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const signal = init.signal
    ? AbortSignal.any([init.signal, timeoutSignal])
    : timeoutSignal;
  return fetch(input, { ...init, signal });
}
