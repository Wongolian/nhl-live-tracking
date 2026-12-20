import type {
  NhlLocalizedString,
  NhlPlayerDraftDetails,
  NhlPlayerGameLogEntry,
  NhlPlayerLandingResponse,
  NhlPlayerSeasonTotal,
  NhlPlayerStatLine,
  NhlPeriodDescriptor,
} from "./types";

type Profile = NhlPlayerLandingResponse;

export interface PlayerHeader extends Pick<
  Profile,
  | "playerId"
  | "firstName"
  | "lastName"
  | "position"
  | "sweaterNumber"
  | "headshot"
  | "age"
  | "hasEdgeStats"
  | "isCaptain"
> {
  heightInches?: number;
  weightPounds?: number;
  isInactiveNHL?: boolean;
  mostRecentSeason?: number;
  badges?: { title?: NhlLocalizedString }[];
  team?: {
    abbrev?: string;
    commonName?: NhlLocalizedString;
    fullTeamName?: NhlLocalizedString;
  };
}

export interface PlayerBio {
  vitals?: Pick<
    Profile,
    | "birthCity"
    | "birthCountry"
    | "birthDate"
    | "birthStateProvince"
    | "shootsCatches"
  > & { actionShot?: string };
  draftDetails?: NhlPlayerDraftDetails;
  bio?: { about?: NhlLocalizedString };
  awards?: {
    name?: NhlLocalizedString;
    description?: NhlLocalizedString;
    trophyLogos?: { light?: string; dark?: string };
    details?: { yearWon?: number; seasonWon?: number }[];
  }[];
}

export interface PlayerGame extends Omit<NhlPlayerGameLogEntry, "gameId"> {
  id?: number;
  gameId?: number;
  homeTeam?: { abbrev?: string };
  awayTeam?: { abbrev?: string };
  homeScore?: number;
  awayScore?: number;
  periodDescriptor?: NhlPeriodDescriptor;
}

type RankedLine = {
  [K in keyof NhlPlayerStatLine]?: {
    value?: NhlPlayerStatLine[K];
    rank?: number;
    rankType?: string;
    isTied?: boolean;
  };
} & { seasonId?: number };

export interface PlayerStats {
  statline?: {
    isPlayerActive?: boolean;
    regularSeason?: { current?: RankedLine; career?: RankedLine };
  };
  last5?: { games?: PlayerGame[]; totals?: Profile["recentTotals"] };
  careerTotals?: Profile["careerTotals"];
  seasonTotals?: (Omit<NhlPlayerSeasonTotal, "leagueAbbrev"> & {
    leagueAbbrev: NhlLocalizedString | string;
  })[];
}

export function normalizeGames(games: PlayerGame[]): NhlPlayerGameLogEntry[] {
  return games.flatMap((game) => {
    // The full log uses id, while player-stats.last5 still uses gameId.
    const gameId = game.id ?? game.gameId;
    if (!gameId || !game.gameDate) return [];
    const home = game.homeRoadFlag === "H";
    return [
      {
        gameId,
        gameDate: game.gameDate,
        homeRoadFlag: game.homeRoadFlag,
        teamAbbrev: (home ? game.homeTeam : game.awayTeam)?.abbrev,
        opponentAbbrev: (home ? game.awayTeam : game.homeTeam)?.abbrev,
        teamScore: home ? game.homeScore : game.awayScore,
        opponentScore: home ? game.awayScore : game.homeScore,
        periodType: game.periodDescriptor?.periodType,
        goals: game.goals,
        assists: game.assists,
        points: game.points,
        plusMinus: game.plusMinus,
        pim: game.pim,
        powerPlayGoals: game.powerPlayGoals,
        shots: game.shots,
        shifts: game.shifts,
        toi: game.toi,
        decision: game.decision,
        shotsAgainst: game.shotsAgainst,
        goalsAgainst: game.goalsAgainst,
        savePctg: game.savePctg,
        shutouts: game.shutouts,
      },
    ];
  });
}

function unpack(line?: RankedLine) {
  const values: NhlPlayerStatLine = {};
  const ranks: NonNullable<Profile["ranks"]> = {};
  for (const [key, stat] of Object.entries(line ?? {})) {
    if (!stat || typeof stat !== "object" || stat.value == null) continue;
    Object.assign(values, { [key]: stat.value });
    if (stat.rank && (stat.rankType === "team" || stat.rankType === "league")) {
      ranks[key as keyof NhlPlayerStatLine] =
        (stat.isTied ? "T-" : "#") +
        stat.rank +
        (stat.rankType === "team" ? " on team" : " in NHL");
    }
  }
  return { values, ranks };
}

// The ranked line covers the headline stats. Traded players can have one
// season row per club, so combine counting stats before computing shooting %.
function seasonLine(
  rows: NhlPlayerSeasonTotal[],
  season?: number,
): NhlPlayerStatLine | undefined {
  rows = rows.filter((row) => row.season === season && row.gameTypeId === 2);
  if (!rows.length) return undefined;
  if (rows.length === 1) return rows[0];
  const totals: NhlPlayerStatLine = {};
  for (const row of rows) {
    for (const key of [
      "gamesPlayed",
      "assists",
      "points",
      "pim",
      "wins",
      "losses",
      "otLosses",
      "shutouts",
      "plusMinus",
      "shots",
      "powerPlayGoals",
      "powerPlayPoints",
      "shorthandedGoals",
      "gameWinningGoals",
      "otGoals",
      "goals",
      "shotsAgainst",
      "goalsAgainst",
      "gamesStarted",
    ] as const) {
      if (row[key] != null) totals[key] = (totals[key] ?? 0) + row[key];
    }
  }
  if (totals.shots && totals.goals != null)
    totals.shootingPctg = totals.goals / totals.shots;
  if (totals.shotsAgainst && totals.goalsAgainst != null)
    totals.savePctg = 1 - totals.goalsAgainst / totals.shotsAgainst;
  return totals;
}

export function normalizeProfile(
  header: PlayerHeader,
  stats?: PlayerStats,
  bio?: PlayerBio,
): Profile {
  const regular = stats?.statline?.regularSeason;
  const current = unpack(regular?.current);
  const career = unpack(regular?.career);
  const season = regular?.current?.seasonId ?? header.mostRecentSeason;
  const seasonTotals = (stats?.seasonTotals ?? []).flatMap((row) => {
    const leagueAbbrev =
      typeof row.leagueAbbrev === "string"
        ? row.leagueAbbrev
        : row.leagueAbbrev?.default;
    return leagueAbbrev === "NHL" ? [{ ...row, leagueAbbrev }] : [];
  });
  const seasonStats = seasonLine(seasonTotals, season);
  const vitals = bio?.vitals;
  return {
    playerId: header.playerId,
    firstName: header.firstName,
    lastName: header.lastName,
    position: header.position,
    sweaterNumber: header.sweaterNumber,
    headshot: header.headshot,
    isActive:
      stats?.statline?.isPlayerActive ??
      (header.isInactiveNHL == null ? undefined : !header.isInactiveNHL),
    isCaptain: header.isCaptain,
    hasEdgeStats: header.hasEdgeStats,
    inHHOF: header.badges?.some(
      (b) => b.title?.default === "Hockey Hall of Fame",
    ),
    currentTeamAbbrev: header.team?.abbrev,
    teamCommonName: header.team?.commonName,
    fullTeamName: header.team?.fullTeamName,
    age: header.age,
    heightInInches: header.heightInches,
    heightInCentimeters:
      header.heightInches && Math.round(header.heightInches * 2.54),
    weightInPounds: header.weightPounds,
    weightInKilograms:
      header.weightPounds && Math.round(header.weightPounds * 0.45359237),
    birthDate: vitals?.birthDate,
    birthCity: vitals?.birthCity,
    birthStateProvince: vitals?.birthStateProvince,
    birthCountry: vitals?.birthCountry,
    shootsCatches: vitals?.shootsCatches,
    heroImage: vitals?.actionShot,
    draftDetails: bio?.draftDetails,
    biography: bio?.bio?.about?.default?.trim(),
    awards: bio?.awards
      ?.filter((a) => a.name?.default)
      .map((a) => ({
        trophy: a.name,
        logos: a.trophyLogos,
        description: a.description?.default,
        // The existing profile counts wins from the v1 seasons array.
        seasons: a.details?.map(({ seasonWon }) => ({ seasonId: seasonWon })),
        years: a.details?.flatMap(({ yearWon, seasonWon }) =>
          yearWon ? [yearWon] : seasonWon ? [seasonWon % 10000] : [],
        ),
      })),
    ranks: current.ranks,
    careerRanks: career.ranks,
    featuredStats: {
      season,
      regularSeason: {
        subSeason:
          regular?.current || seasonStats
            ? { ...seasonStats, ...current.values }
            : undefined,
        career: regular?.career ? career.values : undefined,
      },
    },
    seasonTotals,
    careerTotals: stats?.careerTotals,
    last5Games: normalizeGames(stats?.last5?.games ?? []),
    recentTotals: stats?.last5?.totals,
  };
}
