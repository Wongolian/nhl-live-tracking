import { cacheLife } from "next/cache";
import { GAME_ID_REGEX } from "@/lib/cacheKeys";
import { fetchWithTimeout, NHL_STATS_REST_BASE, NhlApiError } from "./client";

export interface NhlShiftEntry {
  id: number;
  gameId: number;
  playerId: number;
  firstName: string;
  lastName: string;
  teamId: number;
  teamAbbrev: string;
  period: number;
  shiftNumber: number;
  startTime: string;
  endTime: string;
  duration: string | null;
  typeCode: number;
}

export interface NhlShiftChartsResponse {
  total: number;
  data: NhlShiftEntry[];
}

export async function fetchNhlShiftCharts(
  gameId: string,
): Promise<NhlShiftChartsResponse> {
  "use cache";

  if (!GAME_ID_REGEX.test(String(gameId))) {
    throw new NhlApiError("Invalid gameId.", 400);
  }

  const res = await fetchWithTimeout(
    `${NHL_STATS_REST_BASE}/shiftcharts?cayenneExp=gameId=${gameId}`,
  );
  if (!res.ok)
    throw new NhlApiError(
      "Shift feed unavailable",
      res.status === 429 ? 429 : 502,
    );
  const json = (await res.json()) as NhlShiftChartsResponse;
  if (!Array.isArray(json?.data)) throw new NhlApiError("Invalid shift data");
  cacheLife("gameDetails");
  return { total: json.total ?? json.data.length, data: json.data };
}
