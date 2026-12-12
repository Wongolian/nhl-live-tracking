import { cacheLife } from "next/cache";
import { PLAYER_ID_REGEX } from "@/lib/cacheKeys";
import {
  fetchWithTimeout,
  NHL_API_BASE,
  NHL_STATS_REST_BASE,
  NhlApiError,
} from "./client";

/* -------------------------------------------------------------------------- */
/* Types for NHL Stats REST + NHL EDGE Tracking                               */
/* -------------------------------------------------------------------------- */

export interface SkaterMergedSeasonStats {
  seasonId: number;
  teamAbbrevs: string;
  positionCode: string;
  gamesPlayed: number;
  // Standard
  goals: number;
  assists: number;
  points: number;
  plusMinus: number;
  pim: number;
  evGoals: number;
  ppGoals: number;
  shGoals: number;
  gwg: number;
  otGoals: number;
  evPoints: number;
  ppPoints: number;
  shPoints: number;
  shots: number;
  shootingPct: number | null;
  timeOnIce: number;
  timeOnIcePerGame: number;
  shiftsPerGame: number | null;
  // Extra / Real-time
  blockedAttempts: number | null;
  missedShots: number | null;
  totalShotAttempts: number | null;
  hits: number | null;
  blockedShots: number | null;
  takeaways: number | null;
  giveaways: number | null;
  emptyNetGoals: number | null;
  emptyNetPoints: number | null;
  firstGoals: number | null;
  // Faceoffs
  faceoffWins: number | null;
  faceoffLosses: number | null;
  faceoffWinPct: number | null;
  // Possession (5v5)
  satFor: number | null;
  satAgainst: number | null;
  satPct: number | null;
  satRelative: number | null;
  satPctClose: number | null;
  satPctTied: number | null;
  usatFor: number | null;
  usatAgainst: number | null;
  usatPct: number | null;
  usatRelative: number | null;
  onIceShootingPct: number | null;
  onIceSavePct: number | null;
  pdo: number | null;
  offensiveZoneStartPct: number | null;
  neutralZoneStartPct: number | null;
  defensiveZoneStartPct: number | null;
  offensiveZoneStartRatio: number | null;
  // Rate metrics (Per 60)
  goalsPer605v5: number | null;
  assistsPer605v5: number | null;
  primaryAssistsPer605v5: number | null;
  secondaryAssistsPer605v5: number | null;
  pointsPer605v5: number | null;
  individualShotsPer60: number | null;
  individualSatPer60: number | null;
  hitsPer60: number | null;
  blocksPer60: number | null;
  takeawaysPer60: number | null;
  giveawaysPer60: number | null;
  netMinorPenaltiesPer60: number | null;
  // On-ice goals & shootout
  evGoalsFor: number | null;
  evGoalsAgainst: number | null;
  evGoalsForPct: number | null;
  ppGoalsFor: number | null;
  ppGoalsAgainst: number | null;
  shGoalsFor: number | null;
  shGoalsAgainst: number | null;
  shootoutShots: number | null;
  shootoutGoals: number | null;
  shootoutPct: number | null;
  shootoutGdg: number | null;
}

export interface GoalieMergedSeasonStats {
  seasonId: number;
  teamAbbrevs: string;
  gamesPlayed: number;
  gamesStarted: number;
  wins: number;
  losses: number;
  otLosses: number;
  savePct: number | null;
  gaa: number | null;
  shotsAgainst: number;
  saves: number;
  goalsAgainst: number;
  shutouts: number;
  timeOnIce: number;
  // Advanced
  qualityStarts: number | null;
  qualityStartsPct: number | null;
  completeGames: number | null;
  completeGamePct: number | null;
  shotsAgainstPer60: number | null;
  goalsForAverage: number | null;
  // Saves by strength
  evShotsAgainst: number | null;
  evSaves: number | null;
  evSavePct: number | null;
  ppShotsAgainst: number | null;
  ppSaves: number | null;
  ppSavePct: number | null;
  shShotsAgainst: number | null;
  shSaves: number | null;
  shSavePct: number | null;
  // Shootout
  shootoutShotsAgainst: number | null;
  shootoutSaves: number | null;
  shootoutSavePct: number | null;
  shootoutWins: number | null;
  shootoutLosses: number | null;
}

export interface EdgeMetricMeasurement {
  imperial?: number;
  metric?: number;
  value?: number;
  percentile?: number;
  leagueAvg?: {
    imperial?: number;
    metric?: number;
    value?: number;
  };
}

export interface EdgeSkaterShotLocation {
  locationCode: string;
  shots?: number;
  shotsPercentile?: number;
  shotsLeagueAvg?: number;
  goals?: number;
  goalsPercentile?: number;
  goalsLeagueAvg?: number;
  shootingPctg?: number;
  shootingPctgPercentile?: number;
  shootingPctgLeagueAvg?: number;
}

export interface EdgeSkaterDetail {
  topShotSpeed?: EdgeMetricMeasurement;
  skatingSpeed?: {
    speedMax?: EdgeMetricMeasurement;
    burstsOver20?: EdgeMetricMeasurement;
  };
  totalDistanceSkated?: EdgeMetricMeasurement;
  sogSummary?: EdgeSkaterShotLocation[];
  zoneTimeDetails?: {
    offensiveZonePctg?: number;
    offensiveZonePercentile?: number;
    offensiveZoneLeagueAvg?: number;
    offensiveZoneEvPctg?: number;
    offensiveZoneEvPercentile?: number;
    offensiveZoneEvLeagueAvg?: number;
    neutralZonePctg?: number;
    neutralZonePercentile?: number;
    neutralZoneLeagueAvg?: number;
    defensiveZonePctg?: number;
    defensiveZonePercentile?: number;
    defensiveZoneLeagueAvg?: number;
  };
}

export interface EdgeGoalieStatEntry {
  value?: number;
  percentile?: number;
  leagueAvg?: number;
}

export interface EdgeGoalieShotLocation {
  locationCode: string;
  goalsAgainst?: number;
  goalsAgainstPercentile?: number;
  saves?: number;
  savesPercentile?: number;
  savePctg?: number;
  savePctgPercentile?: number;
  savePctgLeagueAvg?: number;
}

export interface EdgeGoalieDetail {
  stats?: {
    goalsAgainstAvg?: EdgeGoalieStatEntry;
    gamesAbove900?: EdgeGoalieStatEntry;
    goalDifferentialPer60?: EdgeGoalieStatEntry;
    goalSupportAvg?: EdgeGoalieStatEntry;
    pointPctg?: EdgeGoalieStatEntry;
  };
  shotLocationSummary?: EdgeGoalieShotLocation[];
}

export interface PlayerAdvancedStatsPayload {
  isGoalie: boolean;
  gameType: 2 | 3;
  skaterSeasons: SkaterMergedSeasonStats[];
  goalieSeasons: GoalieMergedSeasonStats[];
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

type RawRow = Record<string, unknown>;

async function fetchStatsReport(
  role: "skater" | "goalie",
  report: string,
  playerId: string,
  gameType: 2 | 3
): Promise<RawRow[]> {
  const cayenne = encodeURIComponent(
    `playerId=${playerId} and gameTypeId=${gameType}`
  );
  const url = `${NHL_STATS_REST_BASE}/${role}/${report}?limit=-1&sort=seasonId&dir=DESC&cayenneExp=${cayenne}`;
  try {
    const res = await fetchWithTimeout(url);
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: RawRow[] };
    return Array.isArray(json.data) ? json.data : [];
  } catch {
    return [];
  }
}

function num(v: unknown): number | null {
  if (typeof v === "number" && !Number.isNaN(v)) return v;
  return null;
}

function num0(v: unknown): number {
  return num(v) ?? 0;
}

function indexBySeason(rows: RawRow[]): Map<number, RawRow> {
  const map = new Map<number, RawRow>();
  for (const row of rows) {
    const seasonId = num(row.seasonId);
    if (seasonId != null) map.set(seasonId, row);
  }
  return map;
}

/* -------------------------------------------------------------------------- */
/* Cached Server Fetchers                                                     */
/* -------------------------------------------------------------------------- */

export async function fetchPlayerAdvancedStats(
  playerId: string,
  isGoalie: boolean,
  gameType: 2 | 3 = 2
): Promise<PlayerAdvancedStatsPayload> {
  "use cache";

  const cleanId = String(playerId).trim();
  if (!PLAYER_ID_REGEX.test(cleanId)) {
    throw new NhlApiError("Invalid NHL player ID.", 400);
  }

  cacheLife("leagueData");

  if (isGoalie) {
    const [summary, advanced, savesByStrength, shootout] = await Promise.all([
      fetchStatsReport("goalie", "summary", cleanId, gameType),
      fetchStatsReport("goalie", "advanced", cleanId, gameType),
      fetchStatsReport("goalie", "savesByStrength", cleanId, gameType),
      fetchStatsReport("goalie", "shootout", cleanId, gameType),
    ]);

    const advMap = indexBySeason(advanced);
    const strMap = indexBySeason(savesByStrength);
    const soMap = indexBySeason(shootout);

    const goalieSeasons: GoalieMergedSeasonStats[] = summary
      .map((s) => {
        const seasonId = num0(s.seasonId);
        const a = advMap.get(seasonId);
        const st = strMap.get(seasonId);
        const so = soMap.get(seasonId);

        return {
          seasonId,
          teamAbbrevs: String(s.teamAbbrevs ?? ""),
          gamesPlayed: num0(s.gamesPlayed),
          gamesStarted: num0(s.gamesStarted),
          wins: num0(s.wins),
          losses: num0(s.losses),
          otLosses: num0(s.otLosses),
          savePct: num(s.savePct),
          gaa: num(s.goalsAgainstAverage),
          shotsAgainst: num0(s.shotsAgainst),
          saves: num0(s.saves),
          goalsAgainst: num0(s.goalsAgainst),
          shutouts: num0(s.shutouts),
          timeOnIce: num0(s.timeOnIce),
          qualityStarts: num(a?.qualityStart),
          qualityStartsPct: num(a?.qualityStartsPct),
          completeGames: num(a?.completeGames),
          completeGamePct: num(a?.completeGamePct),
          shotsAgainstPer60: num(a?.shotsAgainstPer60),
          goalsForAverage: num(a?.goalsForAverage),
          evShotsAgainst: num(st?.evShotsAgainst),
          evSaves: num(st?.evSaves),
          evSavePct: num(st?.evSavePct),
          ppShotsAgainst: num(st?.ppShotsAgainst),
          ppSaves: num(st?.ppSaves),
          ppSavePct: num(st?.ppSavePct),
          shShotsAgainst: num(st?.shShotsAgainst),
          shSaves: num(st?.shSaves),
          shSavePct: num(st?.shSavePct),
          shootoutShotsAgainst: num(so?.shootoutShotsAgainst),
          shootoutSaves: num(so?.shootoutSaves),
          shootoutSavePct: num(so?.shootoutSavePct),
          shootoutWins: num(so?.shootoutWins),
          shootoutLosses: num(so?.shootoutLosses),
        };
      })
      .sort((a, b) => b.seasonId - a.seasonId);

    return {
      isGoalie: true,
      gameType,
      skaterSeasons: [],
      goalieSeasons,
    };
  }

  // Skater: NHL Stats REST spreads advanced metrics across 10 separate report endpoints;
  // fetch all reports in parallel and join by 8-digit seasonId.
  const [
    summary,
    realtime,
    summaryshooting,
    percentages,
    puckPossessions,
    scoringRates,
    faceoffwins,
    goalsForAgainst,
    timeonice,
    shootout,
  ] = await Promise.all([
    fetchStatsReport("skater", "summary", cleanId, gameType),
    fetchStatsReport("skater", "realtime", cleanId, gameType),
    fetchStatsReport("skater", "summaryshooting", cleanId, gameType),
    fetchStatsReport("skater", "percentages", cleanId, gameType),
    fetchStatsReport("skater", "puckPossessions", cleanId, gameType),
    fetchStatsReport("skater", "scoringRates", cleanId, gameType),
    fetchStatsReport("skater", "faceoffwins", cleanId, gameType),
    fetchStatsReport("skater", "goalsForAgainst", cleanId, gameType),
    fetchStatsReport("skater", "timeonice", cleanId, gameType),
    fetchStatsReport("skater", "shootout", cleanId, gameType),
  ]);

  const rtMap = indexBySeason(realtime);
  const ssMap = indexBySeason(summaryshooting);
  const pctMap = indexBySeason(percentages);
  const ppMap = indexBySeason(puckPossessions);
  const srMap = indexBySeason(scoringRates);
  const foMap = indexBySeason(faceoffwins);
  const gfaMap = indexBySeason(goalsForAgainst);
  const toiMap = indexBySeason(timeonice);
  const soMap = indexBySeason(shootout);

  const skaterSeasons: SkaterMergedSeasonStats[] = summary
    .map((s) => {
      const seasonId = num0(s.seasonId);
      const rt = rtMap.get(seasonId);
      const ss = ssMap.get(seasonId);
      const pct = pctMap.get(seasonId);
      const pp = ppMap.get(seasonId);
      const sr = srMap.get(seasonId);
      const fo = foMap.get(seasonId);
      const gfa = gfaMap.get(seasonId);
      const toi = toiMap.get(seasonId);
      const so = soMap.get(seasonId);

      const gp = num0(s.gamesPlayed);
      const toiPerGame = num0(s.timeOnIcePerGame);
      const totalToi = num(toi?.timeOnIce) ?? Math.round(toiPerGame * gp);

      return {
        seasonId,
        teamAbbrevs: String(s.teamAbbrevs ?? ""),
        positionCode: String(s.positionCode ?? ""),
        gamesPlayed: gp,
        goals: num0(s.goals),
        assists: num0(s.assists),
        points: num0(s.points),
        plusMinus: num0(s.plusMinus),
        pim: num0(s.penaltyMinutes),
        evGoals: num0(s.evGoals),
        ppGoals: num0(s.ppGoals),
        shGoals: num0(s.shGoals),
        gwg: num0(s.gameWinningGoals),
        otGoals: num0(s.otGoals),
        evPoints: num0(s.evPoints),
        ppPoints: num0(s.ppPoints),
        shPoints: num0(s.shPoints),
        shots: num0(s.shots),
        shootingPct: num(s.shootingPct),
        timeOnIce: totalToi,
        timeOnIcePerGame: toiPerGame,
        shiftsPerGame: num(toi?.shiftsPerGame),
        blockedAttempts: num(rt?.shotAttemptsBlocked),
        missedShots: num(rt?.missedShots),
        totalShotAttempts: num(rt?.totalShotAttempts),
        hits: num(rt?.hits),
        blockedShots: num(rt?.blockedShots),
        takeaways: num(rt?.takeaways),
        giveaways: num(rt?.giveaways),
        emptyNetGoals: num(rt?.emptyNetGoals),
        emptyNetPoints: num(rt?.emptyNetPoints),
        firstGoals: num(rt?.firstGoals),
        faceoffWins: num(fo?.totalFaceoffWins),
        faceoffLosses: num(fo?.totalFaceoffLosses),
        faceoffWinPct: num(fo?.faceoffWinPct) ?? num(s.faceoffWinPct),
        satFor: num(ss?.satFor),
        satAgainst: num(ss?.satAgainst),
        satPct: num(pct?.satPercentage) ?? num(pp?.satPct),
        satRelative: num(ss?.satRelative) ?? num(pct?.satRelative),
        satPctClose: num(pct?.satPercentageClose),
        satPctTied: num(pct?.satPercentageTied),
        usatFor: num(ss?.usatFor),
        usatAgainst: num(ss?.usatAgainst),
        usatPct: num(pct?.usatPercentage) ?? num(pp?.usatPct),
        usatRelative: num(ss?.usatRelative) ?? num(pct?.usatRelative),
        onIceShootingPct:
          num(pct?.shootingPct5v5) ?? num(pp?.onIceShootingPct),
        onIceSavePct: num(pct?.skaterSavePct5v5),
        pdo: num(pct?.skaterShootingPlusSavePct5v5),
        offensiveZoneStartPct: num(pp?.offensiveZoneStartPct),
        neutralZoneStartPct: num(pp?.neutralZoneStartPct),
        defensiveZoneStartPct: num(pp?.defensiveZoneStartPct),
        offensiveZoneStartRatio:
          num(pp?.offensiveZoneStartRatio) ?? num(pct?.zoneStartPct5v5),
        goalsPer605v5: num(sr?.goalsPer605v5),
        assistsPer605v5: num(sr?.assistsPer605v5),
        primaryAssistsPer605v5: num(sr?.primaryAssistsPer605v5),
        secondaryAssistsPer605v5: num(sr?.secondaryAssistsPer605v5),
        pointsPer605v5: num(sr?.pointsPer605v5),
        individualShotsPer60: num(pp?.individualShotsForPer60),
        individualSatPer60: num(pp?.individualSatForPer60),
        hitsPer60: num(rt?.hitsPer60),
        blocksPer60: num(rt?.blockedShotsPer60),
        takeawaysPer60: num(rt?.takeawaysPer60),
        giveawaysPer60: num(rt?.giveawaysPer60),
        netMinorPenaltiesPer60: num(sr?.netMinorPenaltiesPer60),
        evGoalsFor: num(gfa?.evenStrengthGoalsFor),
        evGoalsAgainst: num(gfa?.evenStrengthGoalsAgainst),
        evGoalsForPct: num(gfa?.evenStrengthGoalsForPct),
        ppGoalsFor: num(gfa?.powerPlayGoalFor),
        ppGoalsAgainst: num(gfa?.powerPlayGoalsAgainst),
        shGoalsFor: num(gfa?.shortHandedGoalsFor),
        shGoalsAgainst: num(gfa?.shortHandedGoalsAgainst),
        shootoutShots: num(so?.shootoutShots),
        shootoutGoals: num(so?.shootoutGoals),
        shootoutPct: num(so?.shootoutShootingPct),
        shootoutGdg: num(so?.shootoutGameDecidingGoals),
      };
    })
    .sort((a, b) => b.seasonId - a.seasonId);

  return {
    isGoalie: false,
    gameType,
    skaterSeasons,
    goalieSeasons: [],
  };
}

export async function fetchEdgeSkaterDetail(
  playerId: string
): Promise<EdgeSkaterDetail | null> {
  "use cache";

  const cleanId = String(playerId).trim();
  if (!PLAYER_ID_REGEX.test(cleanId)) {
    cacheLife("leagueData");
    return null;
  }

  try {
    const res = await fetchWithTimeout(
      `${NHL_API_BASE}/edge/skater-detail/${cleanId}/now`
    );
    if (!res.ok) {
      if (res.status === 404) {
        cacheLife("leagueData");
      } else {
        cacheLife("liveScores");
      }
      return null;
    }
    cacheLife("leagueData");
    return (await res.json()) as EdgeSkaterDetail;
  } catch {
    cacheLife("liveScores");
    return null;
  }
}

export async function fetchEdgeGoalieDetail(
  playerId: string
): Promise<EdgeGoalieDetail | null> {
  "use cache";

  const cleanId = String(playerId).trim();
  if (!PLAYER_ID_REGEX.test(cleanId)) {
    cacheLife("leagueData");
    return null;
  }

  try {
    const res = await fetchWithTimeout(
      `${NHL_API_BASE}/edge/goalie-detail/${cleanId}/now`
    );
    if (!res.ok) {
      if (res.status === 404) {
        cacheLife("leagueData");
      } else {
        cacheLife("liveScores");
      }
      return null;
    }
    cacheLife("leagueData");
    return (await res.json()) as EdgeGoalieDetail;
  } catch {
    cacheLife("liveScores");
    return null;
  }
}
