import type { FantasyCategoryKey } from "@/lib/watchlist";

/**
 * Maps ESPN Fantasy Hockey (`fhl`) numeric `proTeamId` identifiers to canonical 3-letter NHL tricodes.
 * Expansion franchises (Seattle `124292`, Utah `129764`) use non-contiguous legacy ESPN IDs.
 */
export const ESPN_PRO_TEAM_TO_NHL_ABBREV: Record<number, string> = {
  1: "BOS",
  2: "BUF",
  3: "CGY",
  4: "CHI",
  5: "DET",
  6: "EDM",
  7: "CAR",
  8: "LAK",
  9: "DAL",
  10: "MTL",
  11: "NJD",
  12: "NYI",
  13: "NYR",
  14: "OTT",
  15: "PHI",
  16: "PIT",
  17: "COL",
  18: "SJS",
  19: "STL",
  20: "TBL",
  21: "TOR",
  22: "VAN",
  23: "WSH",
  25: "ANA",
  26: "FLA",
  27: "NSH",
  28: "WPG",
  29: "CBJ",
  30: "MIN",
  37: "VGK",
  124292: "SEA",
  129764: "UTA",
};

/** Maps ESPN `lineupSlotId` numbers to roster slot labels and starter/bench/IR sections. */
export const ESPN_LINEUP_SLOT_MAP: Record<
  number,
  { label: string; group: "active" | "bench" | "ir" }
> = {
  0: { label: "C", group: "active" },
  1: { label: "LW", group: "active" },
  2: { label: "RW", group: "active" },
  3: { label: "F", group: "active" },
  4: { label: "D", group: "active" },
  5: { label: "G", group: "active" },
  6: { label: "UTIL", group: "active" },
  7: { label: "BE", group: "bench" },
  8: { label: "IR", group: "ir" },
  9: { label: "IR+", group: "ir" },
};

export const ESPN_DEFAULT_POS_MAP: Record<number, string> = {
  1: "C",
  2: "LW",
  3: "RW",
  4: "D",
  5: "G",
};

export interface EspnStatMeta {
  id: string;
  abbrev: string;
  label: string;
  isGoalie?: boolean;
  lowerIsBetter?: boolean;
  decimals?: number;
  pointsWeight?: number;
  watchlistKey?: FantasyCategoryKey;
}

export const ESPN_FHL_STATS_MAP: Record<string, EspnStatMeta> = {
  "0": { id: "0", abbrev: "GS", label: "Games Started", isGoalie: true },
  "1": { id: "1", abbrev: "W", label: "Wins", isGoalie: true },
  "2": { id: "2", abbrev: "L", label: "Losses", isGoalie: true, lowerIsBetter: true },
  "3": { id: "3", abbrev: "SA", label: "Shots Against", isGoalie: true },
  "4": { id: "4", abbrev: "GA", label: "Goals Against", isGoalie: true, lowerIsBetter: true },
  "6": { id: "6", abbrev: "SV", label: "Saves", isGoalie: true },
  "7": { id: "7", abbrev: "SO", label: "Shutouts", isGoalie: true },
  "9": { id: "9", abbrev: "OTL", label: "OT Losses", isGoalie: true },
  "10": {
    id: "10",
    abbrev: "GAA",
    label: "Goals Against Avg",
    isGoalie: true,
    lowerIsBetter: true,
    decimals: 2,
  },
  "11": {
    id: "11",
    abbrev: "SV%",
    label: "Save %",
    isGoalie: true,
    decimals: 3,
  },
  "13": { id: "13", abbrev: "G", label: "Goals", watchlistKey: "goals" },
  "14": { id: "14", abbrev: "A", label: "Assists", watchlistKey: "assists" },
  "15": { id: "15", abbrev: "+/-", label: "Plus/Minus", watchlistKey: "plusMinus" },
  "16": { id: "16", abbrev: "PTS", label: "Points", watchlistKey: "points" },
  "17": { id: "17", abbrev: "PIM", label: "Penalty Minutes", watchlistKey: "pim" },
  "18": { id: "18", abbrev: "PPG", label: "Power Play Goals", watchlistKey: "ppg" },
  "19": { id: "19", abbrev: "PPA", label: "Power Play Assists" },
  "20": { id: "20", abbrev: "SHG", label: "Shorthanded Goals", watchlistKey: "shg" },
  "21": { id: "21", abbrev: "SHA", label: "Shorthanded Assists", watchlistKey: "sha" },
  "22": { id: "22", abbrev: "GWG", label: "Game-Winning Goals", watchlistKey: "gwg" },
  "23": { id: "23", abbrev: "FOW", label: "Faceoffs Won" },
  "24": { id: "24", abbrev: "FOL", label: "Faceoffs Lost", lowerIsBetter: true },
  "28": { id: "28", abbrev: "HAT", label: "Hat Tricks" },
  "29": { id: "29", abbrev: "SOG", label: "Shots on Goal", watchlistKey: "sog" },
  "31": { id: "31", abbrev: "HIT", label: "Hits", watchlistKey: "hits" },
  "32": { id: "32", abbrev: "BLK", label: "Blocked Shots", watchlistKey: "blockedShots" },
  "33": { id: "33", abbrev: "DEF", label: "Defensemen Points" },
  "34": { id: "34", abbrev: "GP", label: "Games Played" },
  "38": { id: "38", abbrev: "PPP", label: "Power Play Points", watchlistKey: "ppp" },
  "39": { id: "39", abbrev: "SHP", label: "Shorthanded Points" },
};

export type EspnStatSplitKey =
  | "season"
  | "last7"
  | "last15"
  | "last30"
  | "projected";

export interface EspnPlayerStatSplit {
  stats: Record<string, number>;
  fantasyPoints: number | null;
}

export interface EspnFantasyRosterPlayer {
  espnId: number;
  fullName: string;
  headshotUrl: string | null;
  nhlTeamAbbrev: string | null;
  position: string;
  lineupSlot: string;
  slotGroup: "active" | "bench" | "ir";
  injuryStatus: string | null;
  injured: boolean;
  percentOwned: number | null;
  fantasyPoints: number | null;
  seasonStats: Record<string, number>;
  statSplits: Record<EspnStatSplitKey, EspnPlayerStatSplit>;
}

export interface EspnFantasyTeam {
  id: number;
  abbrev: string;
  name: string;
  logo: string | null;
  wins: number;
  losses: number;
  ties: number;
  winPct: number;
  pointsFor: number;
  pointsAgainst: number;
  totalPoints: number;
  pointsBack: number;
  pointsDelta: number | null;
  valuesByStat: Record<string, number>;
  pointsByStat: Record<string, number>;
  rank: number;
  roster: EspnFantasyRosterPlayer[];
}

export interface EspnMatchupCategoryRow {
  statId: string;
  abbrev: string;
  label: string;
  homeValue: number;
  awayValue: number;
  lowerIsBetter: boolean;
  decimals: number;
  leader: "home" | "away" | "tie";
}

export interface EspnFantasyMatchup {
  matchupPeriodId: number;
  homeTeamId: number;
  awayTeamId: number;
  homeTotalPoints: number;
  awayTotalPoints: number;
  homeCatWins: number;
  awayCatWins: number;
  catTies: number;
  categories: EspnMatchupCategoryRow[];
}

export type EspnLeagueFormat =
  | "TOTAL_POINTS"
  | "ROTO"
  | "H2H_POINTS"
  | "H2H_CATEGORY";

export interface EspnFantasyLeagueData {
  leagueId: string;
  seasonId: number;
  name: string;
  scoringType: string;
  leagueFormat: EspnLeagueFormat;
  isH2H: boolean;
  isCategoryLeague: boolean;
  currentMatchupPeriod: number;
  scoringPeriodId: number;
  scoringCategories: EspnStatMeta[];
  scoringWeights: Record<string, number>;
  watchlistCategories: FantasyCategoryKey[];
  teams: EspnFantasyTeam[];
  currentMatchups: EspnFantasyMatchup[];
}

/* Raw ESPN FHL payload shapes (partial, defensive) */
interface RawScoringItem {
  statId?: number;
  points?: number;
  pointsOverrides?: Record<string, number>;
  isReverseItem?: boolean;
}

interface RawRosterEntry {
  lineupSlotId?: number;
  playerPoolEntry?: {
    appliedStatTotal?: number;
    player?: {
      id?: number;
      fullName?: string;
      proTeamId?: number;
      defaultPositionId?: number;
      injured?: boolean;
      injuryStatus?: string;
      ownership?: { percentOwned?: number };
      stats?: {
        statSourceId?: number;
        statSplitTypeId?: number;
        seasonId?: number;
        appliedTotal?: number;
        stats?: Record<string, number>;
      }[];
    };
  };
}

interface RawTeam {
  id?: number;
  abbrev?: string;
  name?: string;
  location?: string;
  nickname?: string;
  logo?: string;
  points?: number;
  pointsAdjusted?: number;
  pointsDelta?: number;
  valuesByStat?: Record<string, number>;
  playoffSeed?: number;
  rankCalculatedFinal?: number;
  record?: {
    overall?: {
      wins?: number;
      losses?: number;
      ties?: number;
      percentage?: number;
      pointsFor?: number;
      pointsAgainst?: number;
    };
  };
  roster?: {
    entries?: RawRosterEntry[];
  };
}

interface RawMatchupSide {
  teamId?: number;
  totalPoints?: number;
  totalPointsLive?: number;
  cumulativeScore?: {
    wins?: number;
    losses?: number;
    ties?: number;
    scoreByStat?: Record<string, { score?: number; result?: string | null }>;
  };
}

interface RawScheduleItem {
  matchupPeriodId?: number;
  home?: RawMatchupSide;
  away?: RawMatchupSide;
}

interface RawEspnFantasyLeague {
  id?: number | string;
  seasonId?: number;
  scoringPeriodId?: number;
  status?: {
    currentMatchupPeriod?: number;
  };
  settings?: {
    name?: string;
    scoringSettings?: {
      scoringType?: string;
      scoringItems?: RawScoringItem[];
    };
  };
  teams?: RawTeam[];
  schedule?: RawScheduleItem[];
}

// Canonical ESPN Fantasy Hockey UI column display order (Skaters then Goalies)
const ESPN_STAT_DISPLAY_ORDER: Record<string, number> = {
  // Skaters (matches ESPN Standings & Roster order)
  "34": 0, // GP
  "13": 1, // G
  "14": 2, // A
  "16": 3, // PTS
  "15": 4, // +/-
  "17": 5, // PIM
  "18": 6, // PPG
  "19": 7, // PPA
  "38": 8, // PPP
  "20": 9, // SHG
  "21": 10, // SHA
  "39": 11, // SHP
  "22": 12, // GWG
  "28": 13, // HAT
  "29": 14, // SOG
  "31": 15, // HIT
  "32": 16, // BLK
  "33": 17, // DEF
  "23": 18, // FOW
  "24": 19, // FOL
  // Goalies (matches ESPN Standings & Roster order)
  "0": 100, // GS
  "1": 101, // W
  "2": 102, // L
  "4": 103, // GA
  "6": 104, // SV
  "7": 105, // SO
  "9": 106, // OTL
  "3": 107, // SA
  "10": 108, // GAA
  "11": 109, // SV%
};

export function formatEspnStatValue(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return "—";
  if (decimals === 3) {
    const formatted = value.toFixed(3);
    return formatted.startsWith("0.") ? formatted.slice(1) : formatted;
  }
  if (decimals > 0) return value.toFixed(decimals);
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function parseEspnFantasyLeague(
  raw: unknown,
  fallbackLeagueId: string,
  fallbackSeasonId: number
): EspnFantasyLeagueData | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as RawEspnFantasyLeague;
  if (!Array.isArray(data.teams) || data.teams.length === 0) return null;

  const seasonId =
    typeof data.seasonId === "number" ? data.seasonId : fallbackSeasonId;
  const currentMatchupPeriod =
    data.status?.currentMatchupPeriod ?? 1;
  const scoringPeriodId = data.scoringPeriodId ?? 1;
  const scoringType = (
    data.settings?.scoringSettings?.scoringType ?? "H2H_CATEGORY"
  ).toUpperCase();
  const isH2H = scoringType.startsWith("H2H");
  const isCategoryLeague =
    scoringType.includes("CATEGORY") || scoringType === "ROTO";
  const leagueFormat: EspnLeagueFormat = isH2H
    ? isCategoryLeague
      ? "H2H_CATEGORY"
      : "H2H_POINTS"
    : scoringType === "ROTO"
      ? "ROTO"
      : "TOTAL_POINTS";

  // Extract active scoring categories in league order
  const scoringCategories: EspnStatMeta[] = [];
  const seenStatIds = new Set<string>();
  for (const item of data.settings?.scoringSettings?.scoringItems ?? []) {
    if (item.statId == null) continue;
    const idStr = String(item.statId);
    if (seenStatIds.has(idStr)) continue;
    seenStatIds.add(idStr);
    const weight =
      typeof item.points === "number" && Number.isFinite(item.points)
        ? item.points
        : undefined;
    const meta = ESPN_FHL_STATS_MAP[idStr];
    if (meta) {
      scoringCategories.push({
        ...meta,
        pointsWeight: weight,
        lowerIsBetter:
          item.isReverseItem !== undefined
            ? Boolean(item.isReverseItem)
            : meta.lowerIsBetter,
      });
    } else {
      scoringCategories.push({
        id: idStr,
        abbrev: `S${idStr}`,
        label: `Stat #${idStr}`,
        pointsWeight: weight,
        lowerIsBetter: Boolean(item.isReverseItem),
      });
    }
  }

  // Sort scoring categories into ESPN's canonical UI display order
  scoringCategories.sort((a, b) => {
    const oa = ESPN_STAT_DISPLAY_ORDER[a.id] ?? (a.isGoalie ? 199 : 99);
    const ob = ESPN_STAT_DISPLAY_ORDER[b.id] ?? (b.isGoalie ? 199 : 99);
    if (oa !== ob) return oa - ob;
    return Number(a.id) - Number(b.id);
  });

  // Map league scoring categories into our Watchlist FantasyCategoryKey list
  const watchlistCatsSet = new Set<FantasyCategoryKey>();
  const scoringWeights: Record<string, number> = {};
  for (const cat of scoringCategories) {
    if (cat.watchlistKey) watchlistCatsSet.add(cat.watchlistKey);
    if (cat.pointsWeight != null && cat.pointsWeight !== 0) {
      scoringWeights[cat.id] = cat.pointsWeight;
    }
  }
  const watchlistCategories = Array.from(watchlistCatsSet);

  const computeWeightedPoints = (
    stats: Record<string, number>
  ): number | null => {
    if (isCategoryLeague) return null;
    let total = 0;
    let hasAny = false;
    for (const cat of scoringCategories) {
      if (cat.pointsWeight && stats[cat.id] != null) {
        total += stats[cat.id] * cat.pointsWeight;
        hasAny = true;
      }
    }
    return hasAny ? Math.round(total * 10) / 10 : null;
  };

  // Parse teams & rosters
  const teams: EspnFantasyTeam[] = data.teams.map((t, idx) => {
    const overall = t.record?.overall;
    const wins = overall?.wins ?? 0;
    const losses = overall?.losses ?? 0;
    const ties = overall?.ties ?? 0;
    const totalGames = wins + losses + ties;
    const winPct =
      overall?.percentage ??
      (totalGames > 0 ? (wins + ties * 0.5) / totalGames : 0);
    const pointsFor = overall?.pointsFor ?? 0;
    const totalPoints =
      typeof t.points === "number" && Number.isFinite(t.points)
        ? t.points
        : pointsFor;

    const combinedName =
      t.name?.trim() ||
      `${t.location ?? ""} ${t.nickname ?? ""}`.trim() ||
      t.abbrev ||
      `Team ${t.id ?? idx + 1}`;

    const roster: EspnFantasyRosterPlayer[] = (t.roster?.entries ?? [])
      .map((entry): EspnFantasyRosterPlayer | null => {
        const player = entry.playerPoolEntry?.player;
        if (!player?.fullName) return null;
        const slotInfo = ESPN_LINEUP_SLOT_MAP[entry.lineupSlotId ?? 7] ?? {
          label: "BE",
          group: "bench" as const,
        };
        const nhlTeamAbbrev =
          player.proTeamId != null
            ? (ESPN_PRO_TEAM_TO_NHL_ABBREV[player.proTeamId] ?? null)
            : null;
        const position =
          player.defaultPositionId != null
            ? (ESPN_DEFAULT_POS_MAP[player.defaultPositionId] ?? "F")
            : "F";

        const rawStatsArr = player.stats ?? [];
        const extractSplit = (
          statSourceId: number,
          statSplitTypeId: number,
          fallbackApplied?: number
        ): EspnPlayerStatSplit => {
          const found = rawStatsArr.find(
            (s) =>
              s.seasonId === seasonId &&
              s.statSourceId === statSourceId &&
              s.statSplitTypeId === statSplitTypeId
          );
          const stats = found?.stats ?? {};
          // Always prefer the split's own appliedTotal or weighted computation over
          // playerPoolEntry.appliedStatTotal (which in mMatchup responses is often
          // only today's daily score rather than full-season fantasy points).
          const fpts =
            typeof found?.appliedTotal === "number"
              ? Math.round(found.appliedTotal * 10) / 10
              : computeWeightedPoints(stats) ??
                (typeof fallbackApplied === "number"
                  ? Math.round(fallbackApplied * 10) / 10
                  : null);
          return { stats, fantasyPoints: fpts };
        };

        const seasonSplit = extractSplit(
          0,
          0,
          entry.playerPoolEntry?.appliedStatTotal
        );
        const statSplits: Record<EspnStatSplitKey, EspnPlayerStatSplit> = {
          season: seasonSplit,
          last7: extractSplit(0, 1),
          last15: extractSplit(0, 2),
          last30: extractSplit(0, 3),
          projected: extractSplit(1, 0),
        };

        const seasonStats = seasonSplit.stats;
        const fantasyPoints = seasonSplit.fantasyPoints;

        const rawInjury = player.injuryStatus?.trim() ?? null;
        const injuryStatus =
          rawInjury && rawInjury.toUpperCase() !== "ACTIVE" ? rawInjury : null;

        return {
          espnId: player.id ?? 0,
          fullName: player.fullName,
          headshotUrl:
            player.id && player.id > 0
              ? `https://a.espncdn.com/i/headshots/nhl/players/full/${player.id}.png`
              : null,
          nhlTeamAbbrev,
          position,
          lineupSlot: slotInfo.label,
          slotGroup: slotInfo.group,
          injuryStatus,
          injured: Boolean(player.injured || injuryStatus),
          percentOwned:
            typeof player.ownership?.percentOwned === "number"
              ? Math.round(player.ownership.percentOwned * 10) / 10
              : null,
          fantasyPoints,
          seasonStats,
          statSplits,
        };
      })
      .filter((p): p is EspnFantasyRosterPlayer => p !== null);

    // Sort roster: active skaters -> active goalies -> bench -> IR
    const groupOrder = { active: 0, bench: 1, ir: 2 };
    roster.sort((a, b) => {
      if (groupOrder[a.slotGroup] !== groupOrder[b.slotGroup]) {
        return groupOrder[a.slotGroup] - groupOrder[b.slotGroup];
      }
      if (a.position === "G" && b.position !== "G") return 1;
      if (a.position !== "G" && b.position === "G") return -1;
      if (!isCategoryLeague && a.fantasyPoints != null && b.fantasyPoints != null) {
        if (b.fantasyPoints !== a.fantasyPoints) {
          return b.fantasyPoints - a.fantasyPoints;
        }
      }
      return a.fullName.localeCompare(b.fullName);
    });

    // Compute per-stat fantasy points (pointsByStat) alongside raw valuesByStat.
    // Detect whether ESPN's valuesByStat already holds raw counts or weighted points.
    const rawValuesByStat = t.valuesByStat ?? {};
    const pointsByStat: Record<string, number> = {};
    if (!isCategoryLeague && Object.keys(rawValuesByStat).length > 0) {
      let sumRaw = 0;
      let sumWeighted = 0;
      for (const cat of scoringCategories) {
        const val = rawValuesByStat[cat.id];
        if (typeof val !== "number") continue;
        sumRaw += val;
        if (cat.pointsWeight != null) {
          sumWeighted += val * cat.pointsWeight;
        }
      }
      const alreadyWeighted =
        totalPoints > 0 &&
        Math.abs(sumRaw - totalPoints) < Math.abs(sumWeighted - totalPoints);

      for (const cat of scoringCategories) {
        const val = rawValuesByStat[cat.id];
        if (typeof val !== "number") continue;
        const pts = alreadyWeighted
          ? val
          : cat.pointsWeight != null
            ? val * cat.pointsWeight
            : val;
        pointsByStat[cat.id] = Math.round(pts * 10) / 10;
      }
    }

    return {
      id: t.id ?? idx + 1,
      abbrev: t.abbrev?.trim() || `T${idx + 1}`,
      name: combinedName,
      logo: t.logo ?? null,
      wins,
      losses,
      ties,
      winPct,
      pointsFor,
      pointsAgainst: overall?.pointsAgainst ?? 0,
      totalPoints,
      pointsBack: 0,
      pointsDelta:
        typeof t.pointsDelta === "number" && Number.isFinite(t.pointsDelta)
          ? Math.round(t.pointsDelta * 10) / 10
          : null,
      valuesByStat: rawValuesByStat,
      pointsByStat,
      rank: t.rankCalculatedFinal || t.playoffSeed || idx + 1,
      roster,
    };
  });

  if (!isH2H) {
    teams.sort((a, b) => {
      if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
      return a.rank - b.rank;
    });
    const leaderPts = teams[0]?.totalPoints ?? 0;
    teams.forEach((t, idx) => {
      t.rank = idx + 1;
      t.pointsBack = Math.max(0, Math.round((leaderPts - t.totalPoints) * 10) / 10);
    });
  } else {
    teams.sort((a, b) => {
      if (b.winPct !== a.winPct) return b.winPct - a.winPct;
      if (b.wins !== a.wins) return b.wins - a.wins;
      if (b.pointsFor !== a.pointsFor) return b.pointsFor - a.pointsFor;
      return a.rank - b.rank;
    });
    teams.forEach((t, idx) => {
      t.rank = idx + 1;
    });
  }

  // Parse current week matchups (only for H2H leagues)
  const currentMatchups: EspnFantasyMatchup[] = !isH2H
    ? []
    : (data.schedule ?? [])
        .filter(
          (m) =>
            m.matchupPeriodId === currentMatchupPeriod &&
            m.home?.teamId != null &&
            m.away?.teamId != null
        )
        .map((m) => {
          const home = m.home!;
          const away = m.away!;
          const homeByStat = home.cumulativeScore?.scoreByStat ?? {};
          const awayByStat = away.cumulativeScore?.scoreByStat ?? {};

          const statList =
            scoringCategories.length > 0
              ? scoringCategories
              : Object.keys(homeByStat)
                  .map((id) => ESPN_FHL_STATS_MAP[id])
                  .filter((x): x is EspnStatMeta => Boolean(x));

          const categories: EspnMatchupCategoryRow[] = [];
          let homeCatWins = 0;
          let awayCatWins = 0;
          let catTies = 0;

          for (const meta of statList) {
            const hRaw = homeByStat[meta.id]?.score;
            const aRaw = awayByStat[meta.id]?.score;
            if (hRaw == null && aRaw == null) continue;
            const homeValue = typeof hRaw === "number" ? hRaw : 0;
            const awayValue = typeof aRaw === "number" ? aRaw : 0;
            const lowerIsBetter = Boolean(meta.lowerIsBetter);

            let leader: "home" | "away" | "tie" = "tie";
            if (Math.abs(homeValue - awayValue) > 1e-6) {
              if (lowerIsBetter) {
                leader = homeValue < awayValue ? "home" : "away";
              } else {
                leader = homeValue > awayValue ? "home" : "away";
              }
            }

            if (leader === "home") homeCatWins += 1;
            else if (leader === "away") awayCatWins += 1;
            else catTies += 1;

            categories.push({
              statId: meta.id,
              abbrev: meta.abbrev,
              label: meta.label,
              homeValue,
              awayValue,
              lowerIsBetter,
              decimals: meta.decimals ?? 0,
              leader,
            });
          }

          return {
            matchupPeriodId: m.matchupPeriodId ?? currentMatchupPeriod,
            homeTeamId: home.teamId!,
            awayTeamId: away.teamId!,
            homeTotalPoints: home.totalPointsLive ?? home.totalPoints ?? 0,
            awayTotalPoints: away.totalPointsLive ?? away.totalPoints ?? 0,
            homeCatWins: home.cumulativeScore?.wins ?? homeCatWins,
            awayCatWins: away.cumulativeScore?.wins ?? awayCatWins,
            catTies: home.cumulativeScore?.ties ?? catTies,
            categories,
          };
        });

  return {
    leagueId: String(data.id ?? fallbackLeagueId),
    seasonId,
    name: data.settings?.name?.trim() || `ESPN League #${fallbackLeagueId}`,
    scoringType,
    leagueFormat,
    isH2H,
    isCategoryLeague,
    currentMatchupPeriod,
    scoringPeriodId,
    scoringCategories,
    scoringWeights,
    watchlistCategories,
    teams,
    currentMatchups,
  };
}
