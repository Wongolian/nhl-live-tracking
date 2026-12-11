import { cacheLife } from "next/cache";
import { NHL_API_BASE, NhlApiError } from "./client";
import type {
  NhlGoalieLeadersResponse,
  NhlSkaterLeadersResponse,
} from "./types";

export async function fetchNhlSkaterLeaders(
  limit = 15
): Promise<NhlSkaterLeadersResponse> {
  "use cache";

  const res = await fetch(
    `${NHL_API_BASE}/skater-stats-leaders/current?limit=${limit}`
  );
  if (!res.ok) {
    throw new NhlApiError(
      "Failed to fetch NHL skater leaders upstream",
      res.status
    );
  }

  cacheLife("leagueData");
  return (await res.json()) as NhlSkaterLeadersResponse;
}

export async function fetchNhlGoalieLeaders(
  limit = 15
): Promise<NhlGoalieLeadersResponse> {
  "use cache";

  const res = await fetch(
    `${NHL_API_BASE}/goalie-stats-leaders/current?limit=${limit}`
  );
  if (!res.ok) {
    throw new NhlApiError(
      "Failed to fetch NHL goalie leaders upstream",
      res.status
    );
  }

  cacheLife("leagueData");
  return (await res.json()) as NhlGoalieLeadersResponse;
}
