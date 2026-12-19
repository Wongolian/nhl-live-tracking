import { cacheLife } from "next/cache";
import { fetchPlayerFeed } from "./player-feed";
import { NHL_API_BASE, NhlApiError } from "./client";
import type {
  NhlGoalieLeadersResponse,
  NhlSkaterLeadersResponse,
} from "./types";

export async function fetchNhlSkaterLeaders(
  limit = 15,
): Promise<NhlSkaterLeadersResponse> {
  "use cache";

  const data = await fetchPlayerFeed<NhlSkaterLeadersResponse>(
    `${NHL_API_BASE}/skater-stats-leaders/current?limit=${limit}`,
  );
  if (!data) {
    throw new NhlApiError("Failed to fetch NHL skater leaders upstream", 404);
  }

  cacheLife("leagueData");
  return data;
}

export async function fetchNhlGoalieLeaders(
  limit = 15,
): Promise<NhlGoalieLeadersResponse> {
  "use cache";

  const data = await fetchPlayerFeed<NhlGoalieLeadersResponse>(
    `${NHL_API_BASE}/goalie-stats-leaders/current?limit=${limit}`,
  );
  if (!data) {
    throw new NhlApiError("Failed to fetch NHL goalie leaders upstream", 404);
  }

  cacheLife("leagueData");
  return data;
}
