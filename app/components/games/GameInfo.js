"use client";

import { useEffect, useState } from "react";
import { Card, Separator, Chip, Button } from "@heroui/react";
import TeamScoreRow from "./TeamScoreRow";
import GameDetailModal from "./GameDetailModal";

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

function formatLocalStartTime(startTimeUTC) {
  if (!startTimeUTC) return "TBD";
  const date = new Date(startTimeUTC);
  if (Number.isNaN(date.getTime())) return "TBD";

  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(date);
}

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

function getPeriodLabel(gameInfo, localStartTime) {
  const {
    timeRemaining,
    running: gameRunning,
    inIntermission: intermission,
  } = gameInfo?.clock ?? {};
  const currentPeriod = gameInfo.period;

  if (gameInfo.gameState === "FUT" || gameInfo.gameState === "PRE") {
    return localStartTime;
  }

  if (intermission) return "INT";

  const periodName = PERIOD_NAMES[currentPeriod];
  if (!periodName) {
    return gameInfo.startTimeUTC ? localStartTime : (gameInfo.gameState ?? "");
  }

  if (!gameRunning && timeRemaining === "00:00") {
    if (currentPeriod === 1 || currentPeriod === 2) {
      return `END ${periodName}`;
    }
    const lastPeriodType = gameInfo.gameOutcome?.lastPeriodType;
    return lastPeriodType && lastPeriodType !== "REG"
      ? `FINAL/${lastPeriodType}`
      : "FINAL";
  }

  return timeRemaining ? `${timeRemaining} ${periodName}` : periodName;
}

export default function GameInfo({
  gameInfo,
  favoriteTeam = null,
  onToggleFavorite,
}) {
  const { awayTeam, homeTeam } = gameInfo;
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [localStartTime, setLocalStartTime] = useState(() =>
    formatLocalStartTime(gameInfo.startTimeUTC)
  );

  useEffect(() => {
    setLocalStartTime(formatLocalStartTime(gameInfo.startTimeUTC));
  }, [gameInfo.startTimeUTC]);

  const statusLabel = getPeriodLabel(gameInfo, localStartTime);
  const broadcasts = getBroadcastSummary(gameInfo.tvBroadcasts);
  const isLive =
    gameInfo.gameState === "LIVE" || gameInfo.gameState === "CRIT";
  const isUpcoming =
    gameInfo.gameState === "FUT" || gameInfo.gameState === "PRE";
  const isFavoriteGame =
    Boolean(favoriteTeam) &&
    (awayTeam?.abbrev === favoriteTeam || homeTeam?.abbrev === favoriteTeam);

  const handleCardClick = (e) => {
    if (e.target.closest("button, a")) return;
    setIsModalOpen(true);
  };

  return (
    <Card
      onClick={handleCardClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setIsModalOpen(true);
        }
      }}
      className={
        isFavoriteGame
          ? "bg-white/95 dark:bg-neutral-900/95 border-2 border-amber-400/80 dark:border-amber-500/70 hover:border-amber-400 shadow-xs text-neutral-900 dark:text-neutral-100 w-full rounded-xl transition-colors cursor-pointer"
          : "bg-white/95 dark:bg-neutral-900/95 border border-neutral-200/90 dark:border-neutral-800/90 hover:border-neutral-300 dark:hover:border-neutral-700 shadow-xs text-neutral-900 dark:text-neutral-100 w-full rounded-xl transition-colors cursor-pointer"
      }
    >
      <Card.Header className="p-3">
        <div className="w-full flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 text-[11px] text-neutral-500 dark:text-neutral-400">
            {isUpcoming ? (
              <>
                <span className="inline-flex items-center rounded bg-neutral-200/80 dark:bg-neutral-800 px-2 py-0.5 text-[11px] font-semibold tracking-tight text-neutral-800 dark:text-neutral-200 shrink-0">
                  {statusLabel}
                </span>
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="truncate text-right">
                    {gameInfo.venue?.default ?? ""}
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 px-2 text-[11px] text-neutral-700 dark:text-neutral-300 shrink-0"
                    onPress={() => setIsModalOpen(true)}
                  >
                    Preview
                  </Button>
                </div>
              </>
            ) : (
              <>
                <span className="truncate">{gameInfo.venue?.default ?? ""}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 px-2 text-[11px] text-neutral-700 dark:text-neutral-300"
                    onPress={() => setIsModalOpen(true)}
                  >
                    Boxscore
                  </Button>
                  <Chip
                    size="sm"
                    color={isLive ? "danger" : "default"}
                    variant={isLive ? "primary" : "soft"}
                    className="font-semibold tracking-tight"
                  >
                    {statusLabel}
                  </Chip>
                </div>
              </>
            )}
          </div>

          {!isUpcoming && (
            <div className="flex items-center justify-end gap-2.5 text-[10px] font-medium uppercase tracking-wider text-neutral-400 dark:text-neutral-500 -mb-1">
              <span className="w-6 text-right">SOG</span>
              <span className="min-w-5 text-right">G</span>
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
        </div>
      </Card.Header>

      {isUpcoming && (
        <>
          <Separator className="bg-neutral-200/80 dark:bg-neutral-800" />
          <Card.Footer className="px-3 py-2 flex items-center justify-center text-[11px] font-medium text-neutral-500 dark:text-neutral-400 truncate">
            {broadcasts || "Broadcast TBD"}
          </Card.Footer>
        </>
      )}

      <GameDetailModal
        gameId={gameInfo.id}
        gameInfo={gameInfo}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />
    </Card>
  );
}