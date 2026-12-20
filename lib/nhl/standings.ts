import { cacheLife } from "next/cache";
import { isCalendarDate, isHistoricalDay } from "@/lib/cacheKeys";
import { fetchWithTimeout, NHL_API_BASE, NhlApiError } from "./client";
import type { NhlStandingsResponse } from "./types";

export async function fetchNhlStandings(
  date: string | null = null
): Promise<NhlStandingsResponse> {
  "use cache";

  if (date && !isCalendarDate(date)) {
    throw new NhlApiError("Invalid date format. Expected YYYY-MM-DD.", 400);
  }

  const targetUrl = date
    ? `${NHL_API_BASE}/standings/${date}`
    : `${NHL_API_BASE}/standings/now`;

  const res = await fetchWithTimeout(targetUrl);
  if (!res.ok) {
    throw new NhlApiError("Failed to fetch NHL standings upstream", res.status);
  }

  const data = (await res.json()) as NhlStandingsResponse;
  if (date && isHistoricalDay(date)) {
    cacheLife("completed");
  } else {
    cacheLife("leagueData");
  }
  return data;
}
