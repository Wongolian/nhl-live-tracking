import { cacheLife } from "next/cache";
import { TEAM_ABBREV_REGEX } from "@/lib/cacheKeys";
import { NHL_API_BASE, NhlApiError } from "./client";
import type {
  NhlClubRosterResponse,
  NhlClubScheduleResponse,
  NhlClubStatsResponse,
} from "./types";

function normalizeAbbrev(abbrev: string): string {
  const code = String(abbrev).trim().toUpperCase();
  if (!TEAM_ABBREV_REGEX.test(code)) {
    throw new NhlApiError("Invalid team abbreviation.", 400);
  }
  return code;
}

export async function fetchNhlClubStats(
  abbrev: string
): Promise<NhlClubStatsResponse | null> {
  "use cache";

  const code = normalizeAbbrev(abbrev);
  const res = await fetch(`${NHL_API_BASE}/club-stats/${code}/now`);
  if (res.status === 404) {
    cacheLife("leagueData");
    return null;
  }
  if (!res.ok) {
    throw new NhlApiError("Failed to fetch club stats upstream", res.status);
  }

  cacheLife("leagueData");
  return (await res.json()) as NhlClubStatsResponse;
}

export async function fetchNhlClubRoster(
  abbrev: string
): Promise<NhlClubRosterResponse | null> {
  "use cache";

  const code = normalizeAbbrev(abbrev);
  const res = await fetch(`${NHL_API_BASE}/roster/${code}/current`);
  if (res.status === 404) {
    cacheLife("leagueData");
    return null;
  }
  if (!res.ok) {
    throw new NhlApiError("Failed to fetch club roster upstream", res.status);
  }

  cacheLife("leagueData");
  return (await res.json()) as NhlClubRosterResponse;
}

export async function fetchNhlClubSchedule(
  abbrev: string
): Promise<NhlClubScheduleResponse | null> {
  "use cache";

  const code = normalizeAbbrev(abbrev);
  const res = await fetch(`${NHL_API_BASE}/club-schedule-season/${code}/now`);
  if (res.status === 404) {
    cacheLife("leagueData");
    return null;
  }
  if (!res.ok) {
    throw new NhlApiError("Failed to fetch club schedule upstream", res.status);
  }

  cacheLife("leagueData");
  return (await res.json()) as NhlClubScheduleResponse;
}
