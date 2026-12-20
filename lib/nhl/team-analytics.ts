import { getCurrentNhlSeasonId } from "@/lib/schedule-strength";
import { cacheLife } from "next/cache";
import { fetchWithTimeout, NHL_STATS_REST_BASE } from "./client";

export interface RankedTeamMetric {
  value: number;
  leagueAvg: number;
  rank: number;
  totalTeams: number;
}

export interface TeamLeagueAnalytics {
  seasonId: number;
  // Possession & 5v5
  satPct: RankedTeamMetric | null;
  usatPct: RankedTeamMetric | null;
  goalsForPct5v5: RankedTeamMetric | null;
  shootingPct5v5: RankedTeamMetric | null;
  savePct5v5: RankedTeamMetric | null;
  // Special Teams & Faceoffs
  ppPct: RankedTeamMetric | null;
  pkPct: RankedTeamMetric | null;
  faceoffWinPct: RankedTeamMetric | null;
  netPenaltiesPer60: RankedTeamMetric | null;
  // Scoring, Shots & Physicality
  goalsForPerGame: RankedTeamMetric | null;
  goalsAgainstPerGame: RankedTeamMetric | null;
  shotsForPerGame: RankedTeamMetric | null;
  shotsAgainstPerGame: RankedTeamMetric | null;
  hitsPerGame: RankedTeamMetric | null;
  blockedShotsPerGame: RankedTeamMetric | null;
  takeawaysPerGame: RankedTeamMetric | null;
}

interface RawTeamRestRow {
  teamId?: number;
  gamesPlayed?: number;
  [key: string]: unknown;
}

/**
 * Ranks a target team's metric against all NHL clubs and computes the league average.
 * Ties share the best (lowest) rank number in standard sports ranking order.
 */
export function computeMetricRank(
  values: { teamId: number; value: number }[],
  targetTeamId: number,
  higherIsBetter: boolean,
): RankedTeamMetric | null {
  const valid = values.filter(
    (v) => Number.isFinite(v.value) && Number.isInteger(v.teamId),
  );
  if (valid.length === 0) return null;

  const target = valid.find((v) => v.teamId === targetTeamId);
  if (!target) return null;

  const sorted = [...valid].sort((a, b) =>
    higherIsBetter ? b.value - a.value : a.value - b.value,
  );
  const rankIdx = sorted.findIndex((v) => v.value === target.value);
  const sum = valid.reduce((acc, v) => acc + v.value, 0);

  return {
    value: target.value,
    leagueAvg: sum / valid.length,
    rank: rankIdx >= 0 ? rankIdx + 1 : valid.length,
    totalTeams: valid.length,
  };
}

async function fetchStatsRestRows(path: string): Promise<RawTeamRestRow[]> {
  "use cache";
  try {
    const res = await fetchWithTimeout(`${NHL_STATS_REST_BASE}${path}`);
    if (!res.ok) {
      cacheLife("liveScores");
      return [];
    }
    const json = (await res.json()) as { data?: unknown };
    if (Array.isArray(json.data) && json.data.length) cacheLife("leagueData");
    else cacheLife("liveScores");
    return Array.isArray(json.data) ? (json.data as RawTeamRestRow[]) : [];
  } catch {
    cacheLife("liveScores");
    return [];
  }
}

function rankFromRows(
  rows: RawTeamRestRow[],
  targetTeamId: number,
  pick: (row: RawTeamRestRow) => number | null,
  higherIsBetter = true,
): RankedTeamMetric | null {
  const list: { teamId: number; value: number }[] = [];
  for (const row of rows) {
    if (typeof row.teamId !== "number") continue;
    const val = pick(row);
    if (val != null && Number.isFinite(val)) {
      list.push({ teamId: row.teamId, value: val });
    }
  }
  return computeMetricRank(list, targetTeamId, higherIsBetter);
}

function numField(row: RawTeamRestRow, key: string): number | null {
  const v = row[key];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function perGameField(row: RawTeamRestRow, key: string): number | null {
  const v = numField(row, key);
  const gp = numField(row, "gamesPlayed");
  if (v == null || gp == null || gp <= 0) return null;
  return v / gp;
}

/**
 * Fetches league-wide NHL Stats REST team reports (`summary`, `percentages`,
 * `realtime`, `penalties`) for a season and computes ranked analytics for `teamId`.
 */
export async function fetchTeamLeagueAnalytics(
  teamId: number,
  seasonId?: number,
): Promise<TeamLeagueAnalytics | null> {
  "use cache";

  if (!Number.isInteger(teamId) || teamId <= 0) {
    cacheLife("leagueData");
    return null;
  }

  const season =
    seasonId && seasonId > 20000000 ? seasonId : getCurrentNhlSeasonId();
  // NHL season reports require both bounds, even for a single season.
  const cayenne = encodeURIComponent(
    `gameTypeId=2 and seasonId<=${season} and seasonId>=${season}`,
  );
  const sort = encodeURIComponent(
    JSON.stringify([{ property: "teamId", direction: "ASC" }]),
  );
  const query = `isAggregate=false&isGame=false&sort=${sort}&start=0&limit=50&cayenneExp=${cayenne}`;

  const [summaryRows, pctRows, realtimeRows, penaltyRows] = await Promise.all([
    fetchStatsRestRows(`/team/summary?${query}`),
    fetchStatsRestRows(`/team/percentages?${query}`),
    fetchStatsRestRows(`/team/realtime?${query}`),
    fetchStatsRestRows(`/team/penalties?${query}`),
  ]);

  if (
    [summaryRows, pctRows, realtimeRows, penaltyRows].every(
      (rows) => rows.length,
    )
  )
    cacheLife("leagueData");
  else cacheLife("liveScores");

  if (
    summaryRows.length === 0 &&
    pctRows.length === 0 &&
    realtimeRows.length === 0 &&
    penaltyRows.length === 0
  ) {
    return null;
  }

  return {
    seasonId: season,
    satPct: rankFromRows(pctRows, teamId, (r) => numField(r, "satPct")),
    usatPct: rankFromRows(pctRows, teamId, (r) => numField(r, "usatPct")),
    goalsForPct5v5: rankFromRows(
      pctRows,
      teamId,
      (r) => numField(r, "goalsForPct5v5") ?? numField(r, "evGoalsForPct"),
    ),
    shootingPct5v5: rankFromRows(pctRows, teamId, (r) =>
      numField(r, "shootingPct5v5"),
    ),
    savePct5v5: rankFromRows(pctRows, teamId, (r) => numField(r, "savePct5v5")),
    ppPct: rankFromRows(summaryRows, teamId, (r) =>
      numField(r, "powerPlayPct"),
    ),
    pkPct: rankFromRows(summaryRows, teamId, (r) =>
      numField(r, "penaltyKillPct"),
    ),
    faceoffWinPct: rankFromRows(summaryRows, teamId, (r) =>
      numField(r, "faceoffWinPct"),
    ),
    netPenaltiesPer60: rankFromRows(penaltyRows, teamId, (r) =>
      numField(r, "netPenaltiesPer60"),
    ),
    goalsForPerGame: rankFromRows(summaryRows, teamId, (r) =>
      numField(r, "goalsForPerGame"),
    ),
    goalsAgainstPerGame: rankFromRows(
      summaryRows,
      teamId,
      (r) => numField(r, "goalsAgainstPerGame"),
      false,
    ),
    shotsForPerGame: rankFromRows(summaryRows, teamId, (r) =>
      numField(r, "shotsForPerGame"),
    ),
    shotsAgainstPerGame: rankFromRows(
      summaryRows,
      teamId,
      (r) => numField(r, "shotsAgainstPerGame"),
      false,
    ),
    hitsPerGame: rankFromRows(
      realtimeRows,
      teamId,
      (r) => numField(r, "hitsPerGame") ?? perGameField(r, "hits"),
    ),
    blockedShotsPerGame: rankFromRows(
      realtimeRows,
      teamId,
      (r) =>
        numField(r, "blockedShotsPerGame") ?? perGameField(r, "blockedShots"),
    ),
    takeawaysPerGame: rankFromRows(
      realtimeRows,
      teamId,
      (r) => numField(r, "takeawaysPerGame") ?? perGameField(r, "takeaways"),
    ),
  };
}
