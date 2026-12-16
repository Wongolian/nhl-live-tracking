"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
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
import { SpotlightBroadcastTicker } from "./spotlight-broadcast-ticker";

const SPOTLIGHT_CYCLE_MS = 25_000;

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
      className="flex min-h-0 flex-1 flex-col gap-1.5"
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
        className="relative shrink-0 overflow-hidden"
        style={
          isDark
            ? {
                backgroundImage: `linear-gradient(90deg, ${awayColor}26 0%, transparent 38%, transparent 62%, ${homeColor}26 100%)`,
              }
            : undefined
        }
      >
        {!isDark && (
          <>
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-1.5"
              style={{ backgroundColor: awayColor }}
            />
            <span
              aria-hidden="true"
              className="absolute inset-y-0 right-0 w-1.5"
              style={{ backgroundColor: homeColor }}
            />
          </>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 sm:px-3.5">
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

          {/* Center: Clean Period / Clock Status Pill + Subtle Auto Toggle */}
          <div className="flex shrink-0 items-center gap-1.5 px-2">
            <button
              type="button"
              onClick={() => onOpenFullModal(activeGame)}
              title="Open full game summary"
              className="cursor-pointer touch-manipulation rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {live ? (
                <Badge
                  variant="live-solid"
                  className="gap-1.5 px-3 py-1 text-sm font-bold uppercase transition-opacity hover:opacity-90"
                >
                  <span className="size-1.5 rounded-full bg-white animate-pulse" />
                  {statusLabel}
                </Badge>
              ) : (
                <Badge
                  variant="secondary"
                  className="px-3 py-1 text-sm font-bold uppercase transition-colors hover:bg-accent"
                >
                  {statusLabel}
                </Badge>
              )}
            </button>

            {pool.length > 1 && (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={autoCycle ? "Pause auto-cycle" : "Resume auto-cycle"}
                title={autoCycle ? "Pause auto-cycle" : "Resume auto-cycle"}
                onClick={() => {
                  setManualGameId(null);
                  setAutoCycle((c) => !c);
                }}
                className="size-7 touch-manipulation text-muted-foreground hover:text-foreground"
              >
                {autoCycle ? (
                  <Pause className="size-3.5" />
                ) : (
                  <Play className="size-3.5" />
                )}
              </Button>
            )}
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
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-1.5 lg:grid-cols-3">
          <Skeleton className="min-h-52 w-full rounded-xl" />
          <Skeleton className="min-h-52 w-full rounded-xl" />
          <Skeleton className="min-h-52 w-full rounded-xl" />
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-1.5 lg:grid-cols-[28fr_36fr_36fr]">
          {/* Panel 1: Snug Shot Map + Period Linescore */}
          {shotMarkers.length > 0 ? (
            <div className="flex min-h-0 flex-col gap-1.5">
              <Card className="shrink-0 overflow-hidden">
                <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-2.5 py-1.5 text-xs">
                  <span className="font-bold text-foreground">Shot Map</span>
                  <div className="flex items-center gap-2 text-[0.6875rem] font-bold tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <span
                        className="size-2 rounded-full"
                        style={{ backgroundColor: awayColor }}
                      />
                      {awayTeam.abbrev} {awayTeam.sog ?? 0}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span
                        className="size-2 rounded-full"
                        style={{ backgroundColor: homeColor }}
                      />
                      {homeTeam.abbrev} {homeTeam.sog ?? 0}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-center p-1.5">
                  <NhlRinkSvg
                    ariaLabel="Compact live shot map"
                    centerLogo={homeLogo}
                    leftBoardLabel={awayTeam.abbrev}
                    rightBoardLabel={homeTeam.abbrev}
                    className="w-full"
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
              {!upcoming && (details?.landing || details?.rightRail?.linescore) && (
                <div className="min-h-0 flex-1 overflow-y-auto">
                  <PeriodLinescoreCard
                    landing={
                      details?.landing
                        ? {
                            ...details.landing,
                            summary: {
                              ...details.landing.summary,
                              linescore:
                                details.landing.summary?.linescore ??
                                details.rightRail?.linescore,
                            },
                          }
                        : null
                    }
                    awayTeam={awayTeam}
                    homeTeam={homeTeam}
                  />
                </div>
              )}
            </div>
          ) : (
            <PeriodLinescoreCard
              landing={details?.landing ?? null}
              awayTeam={awayTeam}
              homeTeam={homeTeam}
            />
          )}

          {/* Panel 2: Latest Goals (or Recent Key Plays on 0-0) */}
          <Card className="flex min-h-0 flex-col overflow-hidden">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-2 text-base">
              <span className="font-extrabold text-foreground">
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
            <div className="min-h-0 flex-1 divide-y divide-border/70 overflow-y-auto">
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
                      <div className="flex min-w-0 items-center gap-3.5">
                        <Avatar
                          className="size-13 shrink-0 border-2"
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
                            <span className="truncate text-base font-extrabold text-foreground">
                              {scorer}
                            </span>
                            {strength && (
                              <Badge
                                variant="warning"
                                className="px-1.5 py-0 text-[0.6875rem]"
                              >
                                {strength}
                              </Badge>
                            )}
                          </div>
                          <div className="text-sm font-medium text-muted-foreground tabular-nums">
                            {gTeam} • {periodLabel} {goal.timeInPeriod ?? ""}
                          </div>
                        </div>
                      </div>

                      {goal.awayScore != null && goal.homeScore != null && (
                        <Badge
                          variant="outline"
                          className="shrink-0 px-2.5 py-0.5 text-base font-black tabular-nums"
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
                    className="flex w-full touch-manipulation items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {p.teamAbbrev && (
                        <TeamLogoBadge abbrev={p.teamAbbrev} size="sm" />
                      )}
                      <div className="min-w-0">
                        <div className="truncate text-base font-bold text-foreground">
                          {p.title}
                        </div>
                        <div className="truncate text-sm text-muted-foreground">
                          {p.detail}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 text-sm font-semibold tabular-nums text-muted-foreground">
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
          <Card className="flex min-h-0 flex-col overflow-hidden">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-2 text-base">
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
            <div className="flex min-h-0 flex-1 flex-col justify-center gap-3 overflow-y-auto p-4">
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
                      <div className="flex items-center justify-between tabular-nums">
                        <span className="text-lg font-black text-foreground">
                          {formatStatDisplay(row.category, row.awayValue)}
                        </span>
                        <span className="text-sm font-semibold text-muted-foreground">
                          {STAT_META[row.category] ?? row.category}
                        </span>
                        <span className="text-lg font-black text-foreground">
                          {formatStatDisplay(row.category, row.homeValue)}
                        </span>
                      </div>
                      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted">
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
              className="h-10 shrink-0 w-full touch-manipulation text-center text-sm font-bold text-primary hover:bg-muted/40"
            >
              Open Full Game Summary
            </button>
          </Card>
        </div>
      )}

      {/* SportsCentre-Style Animated Broadcast BottomLine Ticker */}
      {games.length > 0 && (
        <SpotlightBroadcastTicker
          games={games}
          activeGameId={activeGame.id}
          favoriteTeam={favoriteTeam}
          onSelectGame={(id) => {
            setManualGameId(id);
            setAutoCycle(false);
          }}
        />
      )}
    </div>
  );
}
