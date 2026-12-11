export const NHL_API_BASE = "https://api-web.nhle.com/v1";
export const NHL_STATS_REST_BASE = "https://api.nhle.com/stats/rest/en";
export const NHL_SCORE_BASE = `${NHL_API_BASE}/score`;
export const NHL_GAMECENTER_BASE = `${NHL_API_BASE}/gamecenter`;

export const LIVE_CACHE_CONTROL =
  "public, max-age=5, s-maxage=15, stale-while-revalidate=30";
export const COMPLETED_CACHE_CONTROL =
  "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400";

export class NhlApiError extends Error {
  status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = "NhlApiError";
    this.status = status;
  }
}
