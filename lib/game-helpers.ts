import { DATE_REGEX } from "@/lib/cacheKeys";
import { PERIOD_NAMES } from "@/lib/gameStatus";
import type {
  NhlBroadcast,
  NhlGoal,
  NhlScoreboardGame,
  NhlSituation,
} from "@/lib/nhl";

const COUNTRY_PRIORITY: Record<string, number> = {
  CA: 0,
  US: 1,
};

function sortBroadcasts(tvBroadcasts: NhlBroadcast[] = []): NhlBroadcast[] {
  return [...tvBroadcasts].sort((a, b) => {
    const countryA = a.countryCode ?? "ZZ";
    const countryB = b.countryCode ?? "ZZ";
    const priorityA = COUNTRY_PRIORITY[countryA] ?? 2;
    const priorityB = COUNTRY_PRIORITY[countryB] ?? 2;
    if (priorityA !== priorityB) return priorityA - priorityB;
    if (countryA !== countryB) return countryA.localeCompare(countryB);
    return (a.sequenceNumber ?? 999) - (b.sequenceNumber ?? 999);
  });
}

export function getBroadcastNetworks(tvBroadcasts: NhlBroadcast[] = []): string[] {
  const sorted = sortBroadcasts(tvBroadcasts);

  const seen = new Set<string>();
  const networks: string[] = [];
  for (const broadcast of sorted) {
    const network = broadcast.network?.trim();
    if (!network || seen.has(network)) continue;
    seen.add(network);
    networks.push(network);
  }
  return networks;
}

export function getBroadcastSummary(tvBroadcasts: NhlBroadcast[] = []): string {
  const sorted = sortBroadcasts(tvBroadcasts);

  const groupedByCountry = new Map<string, Set<string>>();
  for (const broadcast of sorted) {
    const network = broadcast.network?.trim();
    if (!network) continue;
    const country = broadcast.countryCode ?? "INTL";
    if (!groupedByCountry.has(country)) {
      groupedByCountry.set(country, new Set());
    }
    groupedByCountry.get(country)!.add(network);
  }

  return Array.from(groupedByCountry.entries())
    .map(([country, networks]) => `${country}: ${Array.from(networks).join(", ")}`)
    .join("  •  ");
}

export function getLiveSituationBadge(game: NhlScoreboardGame): string | null {
  const situation = game.situation;
  if (!situation) return null;

  const sides = [
    { abbrev: game.awayTeam?.abbrev, data: situation.awayTeam },
    { abbrev: game.homeTeam?.abbrev, data: situation.homeTeam },
  ];

  for (const side of sides) {
    const descriptions = side.data?.situationDescriptions ?? [];
    if (descriptions.includes("PP")) {
      return side.abbrev ? `${side.abbrev} PP` : "PP";
    }
    if (descriptions.includes("EN")) {
      return side.abbrev ? `${side.abbrev} EN` : "EN";
    }
  }
  return null;
}

export function getTeamSituationTag(
  situation?: NhlSituation | null,
  side: "away" | "home" = "away"
): "PP" | "EN" | null {
  const descriptions =
    side === "away"
      ? situation?.awayTeam?.situationDescriptions
      : situation?.homeTeam?.situationDescriptions;
  if (!descriptions || descriptions.length === 0) return null;
  if (descriptions.includes("PP")) return "PP";
  if (descriptions.includes("EN")) return "EN";
  return null;
}

export function getGoalScorerName(goal?: NhlGoal | null): string | null {
  if (!goal) return null;
  if (goal.name?.default) return goal.name.default;
  if (goal.firstName?.default || goal.lastName?.default) {
    return `${goal.firstName?.default ?? ""} ${goal.lastName?.default ?? ""}`.trim();
  }
  return goal.scorer?.default ?? null;
}

export function getGoalTeamAbbrev(goal?: NhlGoal | null): string {
  if (!goal?.teamAbbrev) return "";
  if (typeof goal.teamAbbrev === "string") {
    return goal.teamAbbrev.toUpperCase();
  }
  return (goal.teamAbbrev.default ?? "").toUpperCase();
}

export function getLatestGoalSummary(goals: NhlGoal[] = []): string | null {
  if (!Array.isArray(goals) || goals.length === 0) return null;
  const lastGoal = goals[goals.length - 1];
  const scorer = getGoalScorerName(lastGoal);
  if (!scorer) return null;

  const periodName =
    (lastGoal.period ? PERIOD_NAMES[lastGoal.period] : undefined) ??
    lastGoal.periodDescriptor?.periodType ??
    "";
  const timePart = [lastGoal.timeInPeriod, periodName]
    .filter(Boolean)
    .join(" ");
  const teamCode = getGoalTeamAbbrev(lastGoal);
  const teamPart = teamCode ? `${teamCode} • ` : "";

  return timePart
    ? `Last goal: ${teamPart}${scorer} (${timePart})`
    : `Last goal: ${teamPart}${scorer}`;
}

export function getFinalGameFooter(game: NhlScoreboardGame): string {
  const awayScore = game.awayTeam?.score ?? 0;
  const homeScore = game.homeTeam?.score ?? 0;
  const lastPeriodType =
    game.gameOutcome?.lastPeriodType ?? game.periodDescriptor?.periodType;

  if (lastPeriodType === "SO") {
    const winner =
      awayScore > homeScore
        ? game.awayTeam?.abbrev
        : homeScore > awayScore
          ? game.homeTeam?.abbrev
          : null;
    return winner ? `${winner} wins in shootout` : "Decided in shootout";
  }

  const goals = Array.isArray(game.goals) ? game.goals : [];
  if (awayScore !== homeScore && goals.length > 0) {
    const awayWon = awayScore > homeScore;
    const winnerAbbrev = awayWon
      ? game.awayTeam?.abbrev
      : game.homeTeam?.abbrev;
    const losingScore = Math.min(awayScore, homeScore);
    const winningGoalNumber = losingScore + 1;

    const gwg = goals.find((goal) => {
      const scoreAfter = awayWon ? goal.awayScore : goal.homeScore;
      const teamCode = getGoalTeamAbbrev(goal);
      return teamCode === winnerAbbrev && scoreAfter === winningGoalNumber;
    });

    const scorer = getGoalScorerName(gwg);
    if (scorer) {
      if (lastPeriodType === "OT") {
        return `OT winner: ${winnerAbbrev} • ${scorer}`;
      }
      return losingScore === 0
        ? `GWG: ${scorer} • ${winnerAbbrev} shutout`
        : `GWG: ${winnerAbbrev} • ${scorer}`;
    }
  }

  return "View boxscore & highlights";
}

export function formatSlateHeading(isoDate?: string | null): string {
  if (!isoDate || !DATE_REGEX.test(isoDate)) {
    return isoDate ?? "Scoreboard";
  }
  const date = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatShortDay(isoDate?: string | null): string {
  if (!isoDate || !DATE_REGEX.test(isoDate)) return isoDate ?? "";
  const date = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate.slice(5);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatTickerDateParts(isoDate?: string | null): {
  month: string;
  day: string;
} {
  if (!isoDate || !DATE_REGEX.test(isoDate)) {
    return { month: "NHL", day: "" };
  }
  const date = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return { month: "NHL", day: "" };
  }
  const month = new Intl.DateTimeFormat("en-US", {
    month: "short",
    timeZone: "UTC",
  })
    .format(date)
    .toUpperCase();
  const day = new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
  return { month, day };
}
