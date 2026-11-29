"use client";

import { Card, Separator, Chip } from "@heroui/react";
import { preload } from "swr";
import { gameDetailsKey } from "../../lib/cacheKeys";
import { jsonFetcher } from "../../lib/fetcher";
import LocalDateTime from "../common/LocalDateTime";
import TeamScoreRow from "./TeamScoreRow";

const PERIOD_NAMES = {
  1: "1st",
  2: "2nd",
  3: "3rd",
  4: "OT",
  5: "SO",
};

const COUNTRY_PRIORITY = {
  CA: 0,
  US: 1,
};

const START_TIME_OPTIONS = {
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
};

function getBroadcastSummary(tvBroadcasts = []) {
  const sorted = [...tvBroadcasts].sort((a, b) => {
    const countryA = a.countryCode ?? "ZZ";
    const countryB = b.countryCode ?? "ZZ";

    const priorityA = COUNTRY_PRIORITY[countryA] ?? 2;
    const priorityB = COUNTRY_PRIORITY[countryB] ?? 2;

    if (priorityA !== priorityB) return priorityA - priorityB;
    if (countryA !== countryB) return countryA.localeCompare(countryB);

    return (a.sequenceNumber ?? 999) - (b.sequenceNumber ?? 999);
  });

  const groupedByCountry = new Map();
  for (const broadcast of sorted) {
    const network = broadcast.network?.trim();
    if (!network) continue;

    const country = broadcast.countryCode ?? "INTL";
    if (!groupedByCountry.has(country)) {
      groupedByCountry.set(country, new Set());
    }
    groupedByCountry.get(country).add(network);
  }

  return Array.from(groupedByCountry.entries())
    .map(([country, networks]) => `${country}: ${Array.from(networks).join(", ")}`)
    .join("  •  ");
}

function getActivePeriodLabel(gameInfo) {
  if (gameInfo.gameState === "OFF" || gameInfo.gameState === "FINAL") {
    const lastPeriodType =
      gameInfo.gameOutcome?.lastPeriodType ??
      gameInfo.periodDescriptor?.periodType;
    return lastPeriodType && lastPeriodType !== "REG"
      ? `FINAL/${lastPeriodType}`
      : "FINAL";
  }

  const {
    timeRemaining,
    running: gameRunning,
    inIntermission: intermission,
  } = gameInfo?.clock ?? {};
  const currentPeriod = gameInfo.period;

  if (intermission) return "INT";

  const periodName = PERIOD_NAMES[currentPeriod];
  if (!periodName) {
    return null;
  }

  if (!gameRunning && timeRemaining === "00:00") {
    if (currentPeriod === 1 || currentPeriod === 2) {
      return `END ${periodName}`;
    }
    const lastPeriodType =
      gameInfo.gameOutcome?.lastPeriodType ??
      gameInfo.periodDescriptor?.periodType;
    return lastPeriodType && lastPeriodType !== "REG"
      ? `FINAL/${lastPeriodType}`
      : "FINAL";
  }

  return timeRemaining ? `${timeRemaining} ${periodName}` : periodName;
}

function getLiveSituationBadge(gameInfo) {
  const situation = gameInfo?.situation;
  if (!situation) return null;

  const sides = [
    { abbrev: gameInfo?.awayTeam?.abbrev, data: situation.awayTeam },
    { abbrev: gameInfo?.homeTeam?.abbrev, data: situation.homeTeam },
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

function getGoalScorerName(goal) {
  return (
    goal?.name?.default ??
    goal?.lastName?.default ??
    goal?.scorer?.default ??
    null
  );
}

function getLatestGoalSummary(goals = []) {
  if (!Array.isArray(goals) || goals.length === 0) return null;
  const lastGoal = goals[goals.length - 1];
  const scorer = getGoalScorerName(lastGoal);
  if (!scorer) return null;

  const periodName =
    PERIOD_NAMES[lastGoal.period] ??
    lastGoal?.periodDescriptor?.periodType ??
    "";
  const timePart = [lastGoal.timeInPeriod, periodName]
    .filter(Boolean)
    .join(" ");
  const teamPart = lastGoal.teamAbbrev ? `${lastGoal.teamAbbrev} • ` : "";

  return timePart
    ? `Last goal: ${teamPart}${scorer} (${timePart})`
    : `Last goal: ${teamPart}${scorer}`;
}

function getFinalGameFooter(gameInfo) {
  const awayScore = gameInfo?.awayTeam?.score ?? 0;
  const homeScore = gameInfo?.homeTeam?.score ?? 0;
  const lastPeriodType =
    gameInfo?.gameOutcome?.lastPeriodType ??
    gameInfo?.periodDescriptor?.periodType;

  if (lastPeriodType === "SO") {
    const winner =
      awayScore > homeScore
        ? gameInfo?.awayTeam?.abbrev
        : homeScore > awayScore
          ? gameInfo?.homeTeam?.abbrev
          : null;
    return winner ? `${winner} wins in shootout` : "Decided in shootout";
  }

  const goals = Array.isArray(gameInfo?.goals) ? gameInfo.goals : [];
  if (awayScore !== homeScore && goals.length > 0) {
    const awayWon = awayScore > homeScore;
    const winnerAbbrev = awayWon
      ? gameInfo?.awayTeam?.abbrev
      : gameInfo?.homeTeam?.abbrev;
    const losingScore = Math.min(awayScore, homeScore);
    const winningGoalNumber = losingScore + 1;

    const gwg = goals.find((goal) => {
      const scoreAfter = awayWon ? goal.awayScore : goal.homeScore;
      const teamCode = goal.teamAbbrev?.default ?? goal.teamAbbrev;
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

export default function GameInfo({
  gameInfo,
  favoriteTeam = null,
  onToggleFavorite,
  onOpenGame,
  onPreloadModal,
}) {
  const { awayTeam, homeTeam } = gameInfo;

  const broadcasts = getBroadcastSummary(gameInfo.tvBroadcasts);
  const isLive =
    gameInfo.gameState === "LIVE" || gameInfo.gameState === "CRIT";
  const isUpcoming =
    gameInfo.gameState === "FUT" || gameInfo.gameState === "PRE";
  const isFavoriteGame =
    Boolean(favoriteTeam) &&
    (awayTeam?.abbrev === favoriteTeam || homeTeam?.abbrev === favoriteTeam);

  const activePeriodLabel = isUpcoming ? null : getActivePeriodLabel(gameInfo);
  const situationBadge = isLive ? getLiveSituationBadge(gameInfo) : null;

  const footerText = isUpcoming
    ? broadcasts || "Broadcast TBD"
    : isLive
      ? getLatestGoalSummary(gameInfo.goals) ||
        broadcasts ||
        "In progress • Click for boxscore"
      : getFinalGameFooter(gameInfo);

  const handleCardClick = (e) => {
    if (e.target.closest("button, a")) return;
    onOpenGame?.(gameInfo);
  };

  const handlePreload = () => {
    if (gameInfo?.id) {
      preload(gameDetailsKey(gameInfo.id), jsonFetcher);
    }
    onPreloadModal?.();
  };

  return (
    <Card
      onClick={handleCardClick}
      onMouseEnter={handlePreload}
      onFocus={handlePreload}
      role="button"
      tabIndex={0}
      aria-label={`${awayTeam?.abbrev ?? "Away"} at ${homeTeam?.abbrev ?? "Home"} — open ${isUpcoming ? "preview" : "boxscore"}`}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpenGame?.(gameInfo);
        }
      }}
        className={
        isFavoriteGame
          ? "h-full w-full min-w-0 cursor-pointer gap-2.5 p-3 sm:p-3.5 ring-2 ring-accent transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          : "h-full w-full min-w-0 cursor-pointer gap-2.5 p-3 sm:p-3.5 transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      }
    >
      <Card.Header className="gap-2">
        <div className="flex w-full min-w-0 items-center justify-between gap-2 text-xs text-muted">
          {isUpcoming ? (
            <>
              <Chip size="sm" variant="soft" className="shrink-0 tabular-nums">
                <LocalDateTime
                  iso={gameInfo.startTimeUTC}
                  options={START_TIME_OPTIONS}
                  fallback="TBD"
                />
              </Chip>
              <span className="min-w-0 truncate text-right">
                {gameInfo.venue?.default ?? ""}
              </span>
            </>
          ) : (
            <>
              <span className="min-w-0 truncate">
                {gameInfo.venue?.default ?? ""}
              </span>
                <div className="flex shrink-0 items-center gap-1.5">
                  {situationBadge && (
                    <Chip size="sm" color="warning" variant="soft">
                      {situationBadge}
                    </Chip>
                  )}
                  <Chip
                    size="sm"
                    color={isLive ? "danger" : "default"}
                    variant={isLive ? "primary" : "soft"}
                    className="gap-1.5 font-semibold tabular-nums"
                  >
                    {isLive && (
                      <span
                        aria-hidden="true"
                        className="size-1.5 rounded-full bg-current animate-pulse motion-reduce:animate-none"
                      />
                    )}
                    <Chip.Label>
                      {activePeriodLabel ??
                        (gameInfo.startTimeUTC ? (
                          <LocalDateTime
                            iso={gameInfo.startTimeUTC}
                            options={START_TIME_OPTIONS}
                            fallback={gameInfo.gameState ?? ""}
                          />
                        ) : (
                          (gameInfo.gameState ?? "")
                        ))}
                    </Chip.Label>
                  </Chip>
                </div>
              </>
            )}
          </div>
        </Card.Header>

        <Card.Content className="flex-1 justify-center gap-1.5">
          {!isUpcoming && (
            <div className="-mb-0.5 flex items-center justify-end gap-2.5 text-[11px] font-medium text-muted">
              <span className="w-7 text-right">SOG</span>
              <span className="min-w-6 text-right">G</span>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <TeamScoreRow
              team={awayTeam}
              isUpcoming={isUpcoming}
              isFavorite={awayTeam?.abbrev === favoriteTeam}
              onToggleFavorite={onToggleFavorite}
              isLeading={(awayTeam.score ?? 0) > (homeTeam.score ?? 0)}
            />
            <TeamScoreRow
              team={homeTeam}
              isUpcoming={isUpcoming}
              isFavorite={homeTeam?.abbrev === favoriteTeam}
              onToggleFavorite={onToggleFavorite}
              isLeading={(homeTeam.score ?? 0) > (awayTeam.score ?? 0)}
            />
          </div>
        </Card.Content>

        <Separator />
        <Card.Footer className="justify-between pt-0.5 text-xs text-muted">
          <span className="w-full truncate text-center tabular-nums">
            {footerText}
          </span>
        </Card.Footer>
      </Card>
  );
}
