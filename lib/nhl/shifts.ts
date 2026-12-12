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
  gameId: string
): Promise<NhlShiftChartsResponse> {
  "use cache";

  if (!GAME_ID_REGEX.test(String(gameId))) {
    throw new NhlApiError("Invalid gameId.", 400);
  }

  try {
    const res = await fetchWithTimeout(
      `${NHL_STATS_REST_BASE}/shiftcharts?cayenneExp=gameId=${gameId}`
    );
    if (!res.ok) {
      cacheLife("liveScores");
      return { total: 0, data: [] };
    }
    const json = (await res.json()) as NhlShiftChartsResponse;
    cacheLife("gameDetails");
    return {
      total: json.total ?? 0,
      data: Array.isArray(json.data) ? json.data : [],
    };
  } catch {
    cacheLife("liveScores");
    return { total: 0, data: [] };
  }
}
