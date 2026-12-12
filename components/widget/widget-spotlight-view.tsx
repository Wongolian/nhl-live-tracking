"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Pause,
  Play,
  Star,
} from "lucide-react";
import useSWR from "swr";
import { PeriodLinescoreCard } from "@/components/game/game-extras";
import { NhlRinkSvg } from "@/components/game/nhl-rink-svg";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { TeamLogoBadge } from "@/components/ui/team-logo-badge";
import { gameDetailsKey, playByPlayKey } from "@/lib/cacheKeys";
import { jsonFetcher } from "@/lib/fetcher";
import {
  getGoalScorerName,
  getGoalTeamAbbrev,
  getTeamSituationTag,
} from "@/lib/game-helpers";
import {
  formatPeriodLabel,
  getGameStatusLabel,
  isGameLive,
  isGameUpcoming,
} from "@/lib/gameStatus";
import { normalizeRinkCoordinates } from "@/lib/goal-replay-utils";
import type {
  NhlGameDetailsPayload,
  NhlGoal,
  NhlPlayByPlayResponse,
  NhlRosterSpot,
  NhlScoreboardGame,
} from "@/lib/nhl";
import {
  getDistinctTeamBarColors,
  getTeamByAbbrev,
  getTeamLogoUrl,
} from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";

const SPOTLIGHT_CYCLE_MS = 25_000;

const SLATE_TIME_OPTIONS: Intl.DateTimeFormatOptions = {
  hour: "numeric",
  minute: "2-digit",
};

const STAT_META: Record<string, string> = {
  sog: "Shots on Goal",
  faceoffWinningPctg: "Faceoff %",
  powerPlay: "Power Play",
  hits: "Hits",
  blockedShots: "Blocked Shots",
  pim: "Penalty Minutes",
};

const KEY_PLAY_TYPES = new Set([
  "shot-on-goal",
  "penalty",
  "hit",
  "blocked-shot",
]);

function parseStatVal(val: number | string | undefined): number {
  if (typeof val === "number") return val;
  if (typeof val === "string") {
    const n = Number.parseFloat(val);
    return Number.isNaN(n) ? 0 : n;
  }
  return 0;
}

function formatStatDisplay(
  category: string,
  val: number | string | undefined
): string {
  if (val == null) return "—";
  if (category === "faceoffWinningPctg" && typeof val === "number") {
    const pct = val <= 1 ? val * 100 : val;
    return `${pct.toFixed(1)}%`;
  }
  return String(val);
}

function spotName(spot?: NhlRosterSpot): string {
  if (!spot) return "";
  return `${spot.firstName?.default ?? ""} ${spot.lastName?.default ?? ""}`.trim();
}

export function WidgetSpotlightView({
  games,
  favoriteTeam,
  onOpenFullModal,
}: {
  games: NhlScoreboardGame[];
  favoriteTeam: string | null;
  onOpenFullModal: (game: NhlScoreboardGame) => void;
}) {
  const isDark = useIsDarkTheme();
  const stripRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const liveGames = useMemo(() => games.filter((g) => isGameLive(g)), [games]);
  const pool = useMemo(
    () => (liveGames.length > 0 ? liveGames : games),
    [liveGames, games]
  );

  const [activeIndex, setActiveIndex] = useState(0);
  const [manualGameId, setManualGameId] = useState<number | null>(null);
  const [autoCycle, setAutoCycle] = useState(liveGames.length > 1);

  useEffect(() => {
    if (!autoCycle || pool.length <= 1) return;
    const id = window.setInterval(() => {
      setManualGameId(null);
      setActiveIndex((prev) => (prev + 1) % pool.length);
    }, SPOTLIGHT_CYCLE_MS);
    return () => window.clearInterval(id);
  }, [autoCycle, pool.length]);

  const safeIndex = pool.length > 0 ? activeIndex % pool.length : 0;
  const manualGame = useMemo(
    () =>
      manualGameId != null
        ? (games.find((g) => g.id === manualGameId) ?? null)
        : null,
    [games, manualGameId]
  );
  const activeGame = manualGame ?? pool[safeIndex] ?? null;

  const { data: details, isLoading: detailsLoading } =
    useSWR<NhlGameDetailsPayload>(
      activeGame ? gameDetailsKey(activeGame.id) : null,
      jsonFetcher,
      {
        revalidateOnFocus: true,
        refreshInterval: activeGame && isGameLive(activeGame) ? 15000 : 60000,
      }
    );

  const activeIsUpcoming = activeGame ? isGameUpcoming(activeGame) : true;
  const { data: playByPlay } = useSWR<NhlPlayByPlayResponse>(
    activeGame && !activeIsUpcoming ? playByPlayKey(activeGame.id) : null,
    jsonFetcher,
    {
      revalidateOnFocus: false,
      refreshInterval: activeGame && isGameLive(activeGame) ? 15000 : 0,
    }
  );

  // Reverse-chronological goals so most recent goals always appear at top
  const recentGoals = useMemo(() => {
    const periods = details?.landing?.summary?.scoring ?? [];
    const flat: {
      goal: NhlGoal;
      periodLabel: string;
    }[] = [];
    for (const p of periods) {
      const label = formatPeriodLabel(p.periodDescriptor, 1, "short");
      for (const g of p.goals ?? []) {
        flat.push({ goal: g, periodLabel: label });
      }
    }
    return flat.reverse();
  }, [details?.landing?.summary?.scoring]);

  // Recent key plays fallback for 0-0 games
  const recentPlays = useMemo(() => {
    if (!playByPlay?.plays?.length) return [];
    const rosterMap = new Map<number, NhlRosterSpot>();
    for (const spot of playByPlay.rosterSpots ?? []) {
      rosterMap.set(spot.playerId, spot);
    }

    const items: {
      id: number;
      teamAbbrev: string;
      title: string;
      detail: string;
      clock: string;
    }[] = [];

    for (let i = playByPlay.plays.length - 1; i >= 0 && items.length < 5; i--) {
      const p = playByPlay.plays[i];
      if (!KEY_PLAY_TYPES.has(p.typeDescKey)) continue;
      const d = p.details;
      const ownerId = d?.eventOwnerTeamId;
      const teamAbbrev =
        ownerId === playByPlay.awayTeam.id
          ? playByPlay.awayTeam.abbrev
          : ownerId === playByPlay.homeTeam.id
            ? playByPlay.homeTeam.abbrev
            : "";
      const pLabel = formatPeriodLabel(p.periodDescriptor, 1, "short");
      const clock = `${pLabel} ${p.timeRemaining ?? p.timeInPeriod ?? ""}`.trim();

      let title = p.typeDescKey.replaceAll("-", " ");
      title = title.replace(/\b\w/g, (ch) => ch.toUpperCase());
      let detail = "";

      if (p.typeDescKey === "shot-on-goal") {
        const shooter = spotName(
          d?.shootingPlayerId ? rosterMap.get(d.shootingPlayerId) : undefined
        );
        detail = shooter
          ? `${shooter}${d?.shotType ? ` (${d.shotType.replaceAll("-", " ")})` : ""}`
          : "Shot on goal";
      } else if (p.typeDescKey === "penalty") {
        const offender = spotName(
          d?.committedByPlayerId
            ? rosterMap.get(d.committedByPlayerId)
            : undefined
        );
        detail = [offender, d?.descKey?.replaceAll("-", " ")]
          .filter(Boolean)
          .join(" — ");
      } else if (p.typeDescKey === "hit") {
        const hitter = spotName(
          d?.hittingPlayerId ? rosterMap.get(d.hittingPlayerId) : undefined
        );
        const hittee = spotName(
          d?.hitteePlayerId ? rosterMap.get(d.hitteePlayerId) : undefined
        );
        detail = hitter && hittee ? `${hitter} on ${hittee}` : hitter || "Body check";
      } else if (p.typeDescKey === "blocked-shot") {
        const blocker = spotName(
          d?.blockingPlayerId ? rosterMap.get(d.blockingPlayerId) : undefined
        );
        detail = blocker ? `Blocked by ${blocker}` : "Blocked shot";
      }

      items.push({ id: p.eventId, teamAbbrev, title, detail, clock });
    }
    return items;
  }, [playByPlay]);

  // Compact rink shot markers (SOG + Goals)
  const shotMarkers = useMemo(() => {
    const plays = playByPlay?.plays ?? [];
    const awayId = playByPlay?.awayTeam?.id;
    const markers: {
      id: number;
      x: number;
      y: number;
      isAway: boolean;
      isGoal: boolean;
    }[] = [];

    for (const play of plays) {
      if (play.typeDescKey !== "goal" && play.typeDescKey !== "shot-on-goal") {
        continue;
      }
      const xRaw = play.details?.xCoord;
      const yRaw = play.details?.yCoord;
      if (typeof xRaw !== "number" || typeof yRaw !== "number") continue;
      const pt = normalizeRinkCoordinates(xRaw, yRaw, false);
      markers.push({
        id: play.eventId,
        x: pt.x,
        y: pt.y,
        isAway: play.details?.eventOwnerTeamId === awayId,
        isGoal: play.typeDescKey === "goal",
      });
    }
    return markers;
  }, [playByPlay]);

  if (!activeGame) {
    return (
      <Card className="p-10 text-center text-sm text-muted-foreground">
        No games scheduled on this slate.
      </Card>
    );
  }

  const source = details?.landing ?? details?.boxscore ?? activeGame;
  const awayTeam =
    details?.boxscore?.awayTeam ??
    details?.landing?.awayTeam ??
    activeGame.awayTeam;
  const homeTeam =
    details?.boxscore?.homeTeam ??
    details?.landing?.homeTeam ??
    activeGame.homeTeam;

  const [awayColor, homeColor] = getDistinctTeamBarColors(
    awayTeam.abbrev,
    homeTeam.abbrev,
    isDark
  );
  const homeLogo = getTeamLogoUrl(
    homeTeam.abbrev,
    isDark ? "dark" : "light"
  );
  const awayCommon =
    awayTeam.commonName?.default ??
    getTeamByAbbrev(awayTeam.abbrev)?.commonName ??
    awayTeam.abbrev;
  const homeCommon =
    homeTeam.commonName?.default ??
    getTeamByAbbrev(homeTeam.abbrev)?.commonName ??
    homeTeam.abbrev;

  const live = isGameLive(source);
  const upcoming = isGameUpcoming(source);
  const statusLabel = getGameStatusLabel(source) ?? "LIVE";
  const isFav =
    Boolean(favoriteTeam) &&
    (awayTeam.abbrev === favoriteTeam || homeTeam.abbrev === favoriteTeam);

  const linescorePeriods =
    details?.rightRail?.linescore?.byPeriod ??
    details?.landing?.summary?.linescore?.byPeriod ??
    [];

  const statPriority = [
    "sog",
    "faceoffWinningPctg",
    "powerPlay",
    "hits",
    "blockedShots",
    "pim",
  ];
  const rawStats = details?.rightRail?.teamGameStats ?? [];
  const compactStats = statPriority
    .map((cat) => rawStats.find((s) => s.category === cat))
    .filter((s): s is NonNullable<typeof s> => s != null)
    .slice(0, 6);

  const awaySituationTag = live
    ? getTeamSituationTag(activeGame.situation, "away")
    : null;
  const homeSituationTag = live
    ? getTeamSituationTag(activeGame.situation, "home")
    : null;

  return (
    <div
      className="flex flex-1 flex-col gap-3"
      onTouchStart={(e) => {
        const t = e.changedTouches[0];
        if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
      }}
      onTouchEnd={(e) => {
        const start = touchStartRef.current;
        touchStartRef.current = null;
        if (!start || pool.length <= 1) return;
        const t = e.changedTouches[0];
        if (!t) return;
        const dx = t.clientX - start.x;
        const dy = t.clientY - start.y;
        if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          setManualGameId(null);
          if (dx < 0) {
            setActiveIndex((prev) => (prev + 1) % pool.length);
          } else {
            setActiveIndex((prev) => (prev - 1 + pool.length) % pool.length);
          }
        }
      }}
    >
      {/* Unified Compact Broadcast Spotlight Banner */}
      <Card
        className="shrink-0 overflow-hidden"
        style={{
          backgroundImage: `linear-gradient(90deg, ${awayColor}26 0%, transparent 38%, transparent 62%, ${homeColor}26 100%)`,
        }}
      >
        <div className="flex h-1.5 w-full">
          <div className="w-1/2" style={{ backgroundColor: awayColor }} />
          <div className="w-1/2" style={{ backgroundColor: homeColor }} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5 sm:px-4">
          {/* Left: Prev + Away */}
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={pool.length <= 1}
              onClick={() => {
                setManualGameId(null);
                setActiveIndex((prev) => (prev - 1 + pool.length) % pool.length);
              }}
              aria-label="Previous game"
              className="size-11 shrink-0 touch-manipulation p-0"
            >
              <ChevronLeft className="size-5" />
            </Button>

            <TeamLogoBadge abbrev={awayTeam.abbrev} size="xl" />

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                {isFav && awayTeam.abbrev === favoriteTeam && (
                  <Star className="size-4 shrink-0 fill-amber-400 text-amber-500" />
                )}
                <span className="truncate text-xl font-black tracking-tight text-foreground sm:text-2xl">
                  {awayCommon}
                </span>
                {awaySituationTag && (
                  <Badge
                    variant="warning"
                    className="px-1.5 py-0 text-xs font-extrabold uppercase"
                  >
                    {awaySituationTag}
                  </Badge>
                )}
              </div>
              <div className="text-sm font-semibold text-muted-foreground tabular-nums">
                {awayTeam.abbrev}
                {!upcoming && awayTeam.sog != null
                  ? ` • SOG ${awayTeam.sog}`
                  : ""}
              </div>
            </div>

            <span className="ml-auto text-4xl font-black tracking-tight tabular-nums text-foreground sm:text-5xl">
              {upcoming ? "–" : (awayTeam.score ?? 0)}
            </span>
          </div>

          {/* Center: Clock + Inline Linescore + Touch Cycle Controls */}
          <div className="flex shrink-0 flex-col items-center gap-1.5 px-2">
            <div className="flex items-center gap-1.5">
              {live ? (
                <Badge
                  variant="live-solid"
                  className="gap-1.5 px-2.5 py-0.5 text-sm font-bold uppercase"
                >
                  <span className="size-1.5 rounded-full bg-white animate-pulse" />
                  {statusLabel}
                </Badge>
              ) : (
                <Badge
                  variant="secondary"
                  className="px-2.5 py-0.5 text-sm font-bold uppercase"
                >
                  {statusLabel}
                </Badge>
              )}
              {linescorePeriods.length > 0 && (
                <div className="hidden items-center gap-1 text-xs font-semibold tabular-nums text-muted-foreground sm:flex">
                  {linescorePeriods.map((p, idx) => (
                    <span
                      key={idx}
                      className="rounded border border-border/70 bg-muted/40 px-1.5 py-0.5"
                    >
                      {formatPeriodLabel(p.periodDescriptor, idx + 1, "short")}{" "}
                      <span className="text-foreground">
                        {p.away ?? 0}-{p.home ?? 0}
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <Badge variant="outline" className="h-7 px-2 text-xs tabular-nums">
                {safeIndex + 1}/{pool.length}
              </Badge>
              {pool.length > 1 && (
                <Button
                  type="button"
                  variant={autoCycle ? "secondary" : "outline"}
                  onClick={() => {
                    setManualGameId(null);
                    setAutoCycle((c) => !c);
                  }}
                  className="h-7 touch-manipulation gap-1 px-2.5 text-xs font-semibold"
                >
                  {autoCycle ? (
                    <>
                      <Pause className="size-3" />
                      Auto
                    </>
                  ) : (
                    <>
                      <Play className="size-3" />
                      Paused
                    </>
                  )}
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenFullModal(activeGame)}
                className="h-7 touch-manipulation gap-1 px-2.5 text-xs font-semibold"
              >
                <Maximize2 className="size-3" />
                Details
              </Button>
            </div>
          </div>

          {/* Right: Home + Next */}
          <div className="flex min-w-0 flex-1 items-center justify-end gap-3">
            <span className="mr-auto text-4xl font-black tracking-tight tabular-nums text-foreground sm:text-5xl">
              {upcoming ? "–" : (homeTeam.score ?? 0)}
            </span>

            <div className="min-w-0 text-right">
              <div className="flex items-center justify-end gap-1.5">
                {isFav && homeTeam.abbrev === favoriteTeam && (
                  <Star className="size-4 shrink-0 fill-amber-400 text-amber-500" />
                )}
                {homeSituationTag && (
                  <Badge
                    variant="warning"
                    className="px-1.5 py-0 text-xs font-extrabold uppercase"
                  >
                    {homeSituationTag}
                  </Badge>
                )}
                <span className="truncate text-xl font-black tracking-tight text-foreground sm:text-2xl">
                  {homeCommon}
                </span>
              </div>
              <div className="text-sm font-semibold text-muted-foreground tabular-nums">
                {!upcoming && homeTeam.sog != null
                  ? `SOG ${homeTeam.sog} • `
                  : ""}
                {homeTeam.abbrev}
              </div>
            </div>

            <TeamLogoBadge abbrev={homeTeam.abbrev} size="xl" />

            <Button
              type="button"
              variant="outline"
              disabled={pool.length <= 1}
              onClick={() => {
                setManualGameId(null);
                setActiveIndex((prev) => (prev + 1) % pool.length);
              }}
              aria-label="Next game"
              className="size-11 shrink-0 touch-manipulation p-0"
            >
              <ChevronRight className="size-5" />
            </Button>
          </div>
        </div>

        {/* Subtle 25s Auto-Cycle Progress Indicator */}
        {autoCycle && pool.length > 1 && (
          <div className="h-0.5 w-full overflow-hidden bg-muted/50">
            <div
              key={`${activeGame.id}-${safeIndex}`}
              className="h-full w-full origin-center bg-primary/70"
              style={{
                animation: `toast-timer-shrink ${SPOTLIGHT_CYCLE_MS}ms linear forwards`,
              }}
            />
          </div>
        )}
      </Card>

      {/* Full-Height 3-Panel Desk Grid */}
      {detailsLoading ? (
        <div className="grid flex-1 grid-cols-1 gap-3 lg:grid-cols-3">
          <Skeleton className="min-h-60 w-full rounded-xl" />
          <Skeleton className="min-h-60 w-full rounded-xl" />
          <Skeleton className="min-h-60 w-full rounded-xl" />
        </div>
      ) : (
        <div className="grid flex-1 grid-cols-1 gap-3 lg:grid-cols-[1.2fr_1fr_0.85fr]">
          {/* Panel 1: Full-Rink Shot Map */}
          {shotMarkers.length > 0 ? (
            <Card className="flex flex-col overflow-hidden">
              <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5 text-sm">
                <span className="font-bold text-foreground">Shot Map</span>
                <div className="flex items-center gap-3 text-xs font-bold tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="size-2.5 rounded-full"
                      style={{ backgroundColor: awayColor }}
                    />
                    {awayTeam.abbrev} {awayTeam.sog ?? 0}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="size-2.5 rounded-full"
                      style={{ backgroundColor: homeColor }}
                    />
                    {homeTeam.abbrev} {homeTeam.sog ?? 0}
                  </span>
                </div>
              </div>
              <div className="flex flex-1 items-center justify-center p-3">
                <NhlRinkSvg
                  ariaLabel="Compact live shot map"
                  centerLogo={homeLogo}
                  leftBoardLabel={awayTeam.abbrev}
                  rightBoardLabel={homeTeam.abbrev}
                  className="max-h-72 w-full"
                >
                  {shotMarkers.map((m) => {
                    const fill = m.isAway ? awayColor : homeColor;
                    return m.isGoal ? (
                      <g key={m.id} transform={`translate(${m.x}, ${m.y})`}>
                        <circle
                          r={3.8}
                          fill={fill}
                          stroke="#ffffff"
                          strokeWidth={0.85}
                        />
                        <circle r={1.4} fill="#ffffff" />
                      </g>
                    ) : (
                      <circle
                        key={m.id}
                        cx={m.x}
                        cy={m.y}
                        r={2.1}
                        fill={fill}
                        fillOpacity={0.78}
                      />
                    );
                  })}
                </NhlRinkSvg>
              </div>
            </Card>
          ) : (
            <PeriodLinescoreCard
              landing={details?.landing ?? null}
              awayTeam={awayTeam}
              homeTeam={homeTeam}
            />
          )}

          {/* Panel 2: Latest Goals (or Recent Key Plays on 0-0) */}
          <Card className="flex flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5 text-sm">
              <span className="font-bold text-foreground">
                {recentGoals.length > 0
                  ? "Latest Goals"
                  : recentPlays.length > 0
                    ? "Recent Key Plays"
                    : "Latest Goals"}
              </span>
              <button
                type="button"
                onClick={() => onOpenFullModal(activeGame)}
                className="touch-manipulation text-xs font-semibold text-primary hover:underline"
              >
                {recentGoals.length > 0
                  ? `All ${recentGoals.length} goals →`
                  : "Full modal →"}
              </button>
            </div>
            <div className="flex-1 divide-y divide-border/70">
              {recentGoals.length > 0 ? (
                recentGoals.slice(0, 5).map(({ goal, periodLabel }, idx) => {
                  const gTeam = getGoalTeamAbbrev(goal) ?? "";
                  const accent =
                    gTeam === awayTeam.abbrev ? awayColor : homeColor;
                  const scorer = getGoalScorerName(goal) ?? "Goal";
                  const headshot = goal.headshot ?? goal.playerHeadshot;
                  const strength =
                    goal.strength && goal.strength !== "ev"
                      ? goal.strength.toUpperCase()
                      : null;

                  return (
                    <button
                      key={`${goal.eventId ?? idx}-${goal.timeInPeriod ?? idx}`}
                      type="button"
                      onClick={() => onOpenFullModal(activeGame)}
                      className="flex w-full touch-manipulation items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-muted/40"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar
                          className="size-11 shrink-0 border-2"
                          style={{ borderColor: accent }}
                        >
                          <AvatarImage
                            src={headshot}
                            alt={scorer}
                            className="object-cover"
                          />
                          <AvatarFallback>{gTeam || "NHL"}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-bold text-foreground">
                              {scorer}
                            </span>
                            {strength && (
                              <Badge
                                variant="warning"
                                className="px-1.5 py-0 text-[0.625rem]"
                              >
                                {strength}
                              </Badge>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground tabular-nums">
                            {gTeam} • {periodLabel} {goal.timeInPeriod ?? ""}
                          </div>
                        </div>
                      </div>

                      {goal.awayScore != null && goal.homeScore != null && (
                        <Badge
                          variant="outline"
                          className="shrink-0 text-sm font-extrabold tabular-nums"
                        >
                          {goal.awayScore}–{goal.homeScore}
                        </Badge>
                      )}
                    </button>
                  );
                })
              ) : recentPlays.length > 0 ? (
                recentPlays.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onOpenFullModal(activeGame)}
                    className="flex w-full touch-manipulation items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-muted/40"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {p.teamAbbrev && (
                        <TeamLogoBadge abbrev={p.teamAbbrev} size="xs" />
                      )}
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-foreground">
                          {p.title}
                        </div>
                        <div className="truncate text-xs text-muted-foreground">
                          {p.detail}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">
                      {p.clock}
                    </span>
                  </button>
                ))
              ) : (
                <div className="flex h-full min-h-40 items-center justify-center p-6 text-center text-sm text-muted-foreground">
                  {upcoming
                    ? "Game has not started yet."
                    : "Waiting for live play-by-play events."}
                </div>
              )}
            </div>
          </Card>

          {/* Panel 3: Live Game Stats */}
          <Card className="flex flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5 text-sm">
              <span className="font-extrabold text-foreground">
                {awayTeam.abbrev}
              </span>
              <span className="font-semibold text-muted-foreground">
                Game Stats
              </span>
              <span className="font-extrabold text-foreground">
                {homeTeam.abbrev}
              </span>
            </div>
            <div className="flex flex-1 flex-col justify-center gap-3 p-4">
              {compactStats.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  Team stats available once play begins.
                </p>
              ) : (
                compactStats.map((row) => {
                  const aNum = parseStatVal(row.awayValue);
                  const hNum = parseStatVal(row.homeValue);
                  const total = aNum + hNum;
                  const awayPct = total > 0 ? (aNum / total) * 100 : 50;
                  return (
                    <div key={row.category} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm tabular-nums">
                        <span className="font-extrabold text-foreground">
                          {formatStatDisplay(row.category, row.awayValue)}
                        </span>
                        <span className="text-xs font-semibold text-muted-foreground">
                          {STAT_META[row.category] ?? row.category}
                        </span>
                        <span className="font-extrabold text-foreground">
                          {formatStatDisplay(row.category, row.homeValue)}
                        </span>
                      </div>
                      <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full"
                          style={{
                            width: `${awayPct}%`,
                            backgroundColor: awayColor,
                          }}
                        />
                        <div
                          className="h-full flex-1"
                          style={{ backgroundColor: homeColor }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <Separator />
            <button
              type="button"
              onClick={() => onOpenFullModal(activeGame)}
              className="h-10 w-full touch-manipulation text-center text-xs font-bold text-primary hover:bg-muted/40"
            >
              Open Full Game Summary
            </button>
          </Card>
        </div>
      )}

      {/* Scrollbar-Free Touch Quick-Switch Slate Strip */}
      {games.length > 1 && (
        <Card className="shrink-0 p-2">
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="ghost"
              aria-label="Scroll games left"
              onClick={() =>
                stripRef.current?.scrollBy({ left: -240, behavior: "smooth" })
              }
              className="hidden size-10 shrink-0 touch-manipulation p-0 sm:inline-flex"
            >
              <ChevronLeft className="size-4" />
            </Button>

            <div
              ref={stripRef}
              className="no-scrollbar flex flex-1 items-center gap-2 overflow-x-auto"
            >
              {games.map((g) => {
                const selected = g.id === activeGame.id;
                const gLive = isGameLive(g);
                const gUp = isGameUpcoming(g);
                const gFav =
                  Boolean(favoriteTeam) &&
                  (g.awayTeam.abbrev === favoriteTeam ||
                    g.homeTeam.abbrev === favoriteTeam);
                const [aCol, hCol] = getDistinctTeamBarColors(
                  g.awayTeam.abbrev,
                  g.homeTeam.abbrev,
                  isDark
                );
                const gStatus = getGameStatusLabel(g) ?? "FINAL";

                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setManualGameId(g.id);
                      setAutoCycle(false);
                    }}
                    style={
                      !selected
                        ? {
                            backgroundImage: isDark
                              ? `linear-gradient(90deg, ${aCol}22 0%, transparent 45%, transparent 55%, ${hCol}22 100%)`
                              : `linear-gradient(90deg, ${aCol}14 0%, transparent 45%, transparent 55%, ${hCol}14 100%)`,
                          }
                        : undefined
                    }
                    className={cn(
                      "flex h-18 min-w-48 shrink-0 touch-manipulation flex-col justify-between overflow-hidden rounded-lg border text-left transition-transform active:scale-95",
                      selected
                        ? "border-primary bg-primary/10 ring-1 ring-primary/40"
                        : gFav
                          ? "border-amber-400/60 bg-card hover:bg-muted/40"
                          : "border-border bg-card hover:bg-muted/40"
                    )}
                  >
                    <div className="flex h-1 w-full">
                      <div className="w-1/2" style={{ backgroundColor: aCol }} />
                      <div className="w-1/2" style={{ backgroundColor: hCol }} />
                    </div>

                    <div className="flex items-center justify-between gap-2 px-2.5 pt-1 text-[0.6875rem]">
                      <div className="flex items-center gap-1 font-bold uppercase">
                        {gFav && (
                          <Star className="size-3 fill-amber-400 text-amber-500" />
                        )}
                        {gLive ? (
                          <span className="inline-flex items-center gap-1 text-live">
                            <span className="size-1.5 rounded-full bg-live animate-pulse" />
                            {gStatus}
                          </span>
                        ) : gUp && g.startTimeUTC ? (
                          <span className="text-muted-foreground tabular-nums">
                            <LocalDateTime
                              iso={g.startTimeUTC}
                              options={SLATE_TIME_OPTIONS}
                              fallback={gStatus}
                            />
                          </span>
                        ) : (
                          <span className="text-muted-foreground">{gStatus}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 px-2.5 pb-1.5 text-sm font-extrabold tabular-nums">
                      <div className="flex items-center gap-1.5">
                        <TeamLogoBadge abbrev={g.awayTeam.abbrev} size="xs" />
                        <span>{g.awayTeam.abbrev}</span>
                        {!gUp && (
                          <span className="text-foreground">
                            {g.awayTeam.score ?? 0}
                          </span>
                        )}
                      </div>
                      <span className="text-[0.625rem] font-normal text-muted-foreground">
                        @
                      </span>
                      <div className="flex items-center gap-1.5">
                        {!gUp && (
                          <span className="text-foreground">
                            {g.homeTeam.score ?? 0}
                          </span>
                        )}
                        <span>{g.homeTeam.abbrev}</span>
                        <TeamLogoBadge abbrev={g.homeTeam.abbrev} size="xs" />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <Button
              type="button"
              variant="ghost"
              aria-label="Scroll games right"
              onClick={() =>
                stripRef.current?.scrollBy({ left: 240, behavior: "smooth" })
              }
              className="hidden size-10 shrink-0 touch-manipulation p-0 sm:inline-flex"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
