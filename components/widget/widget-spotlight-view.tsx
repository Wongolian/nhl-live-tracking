"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";
import useSWR from "swr";
import { NhlRinkSvg } from "@/components/game/nhl-rink-svg";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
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
import { jersey } from "@/lib/jersey";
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
  autoCycle = true,
  onAutoCycleChange,
  onOpenFullModal,
}: {
  games: NhlScoreboardGame[];
  favoriteTeam: string | null;
  autoCycle?: boolean;
  onAutoCycleChange?: (next: boolean) => void;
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
  const isAutoCycling = autoCycle && pool.length > 1;

  useEffect(() => {
    if (!isAutoCycling) return;
    const id = window.setInterval(() => {
      setManualGameId(null);
      setActiveIndex((prev) => (prev + 1) % pool.length);
    }, SPOTLIGHT_CYCLE_MS);
    return () => window.clearInterval(id);
  }, [isAutoCycling, pool.length]);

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
      {/* Club-Branded 50/50 Split Broadcast Spotlight Banner */}
      <div className="relative shrink-0 overflow-hidden rounded-xl border border-border bg-[#0c1018]">
        <div className="relative grid grid-cols-2 items-stretch">
          {/* Left Half: Away Club Jersey Gradient */}
          <div
            style={jersey(awayTeam.abbrev)}
            className="arena-side away px-3! py-2.5! pr-28! sm:px-4! sm:pr-36!"
          >
            <Button
              type="button"
              variant="ghost"
              disabled={pool.length <= 1}
              onClick={() => {
                setManualGameId(null);
                setActiveIndex((prev) => (prev - 1 + pool.length) % pool.length);
              }}
              aria-label="Previous game"
              className="size-11 shrink-0 touch-manipulation rounded-full border border-white/20 bg-black/30 p-0 text-white hover:bg-black/50"
            >
              <ChevronLeft className="size-5" />
            </Button>

            <Image
              unoptimized
              loading="eager"
              src={getTeamLogoUrl(awayTeam.abbrev, "dark")}
              alt={awayCommon}
              width={56}
              height={56}
              className="size-11 shrink-0 object-contain drop-shadow-[0_8px_12px_rgba(0,0,0,0.45)] sm:size-14"
            />

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                {isFav && awayTeam.abbrev === favoriteTeam && (
                  <Star className="size-4 shrink-0 fill-amber-400 text-amber-500" />
                )}
                <span className="truncate text-lg font-black tracking-tight text-white sm:text-2xl">
                  {awayCommon}
                </span>
                {awaySituationTag && (
                  <Badge
                    variant="warning"
                    className="border border-amber-400/80 bg-[#0b0f17]/90 px-2 py-0 text-xs font-extrabold uppercase tracking-wide text-amber-300 shadow-sm [text-shadow:none]"
                  >
                    {awaySituationTag}
                  </Badge>
                )}
              </div>
              <div className="text-xs font-semibold text-white/80 tabular-nums sm:text-sm">
                {awayTeam.abbrev}
                {!upcoming && awayTeam.sog != null
                  ? ` • SOG ${awayTeam.sog}`
                  : ""}
              </div>
            </div>
          </div>

          {/* Right Half: Home Club Jersey Gradient (Symmetrical with Away) */}
          <div
            style={jersey(homeTeam.abbrev)}
            className="arena-side home px-3! py-2.5! pl-28! sm:px-4! sm:pl-36!"
          >
            <Button
              type="button"
              variant="ghost"
              disabled={pool.length <= 1}
              onClick={() => {
                setManualGameId(null);
                setActiveIndex((prev) => (prev + 1) % pool.length);
              }}
              aria-label="Next game"
              className="size-11 shrink-0 touch-manipulation rounded-full border border-white/20 bg-black/30 p-0 text-white hover:bg-black/50"
            >
              <ChevronRight className="size-5" />
            </Button>

            <Image
              unoptimized
              loading="eager"
              src={getTeamLogoUrl(homeTeam.abbrev, "dark")}
              alt={homeCommon}
              width={56}
              height={56}
              className="size-11 shrink-0 object-contain drop-shadow-[0_8px_12px_rgba(0,0,0,0.45)] sm:size-14"
            />

            <div className="min-w-0 flex-1 text-right">
              <div className="flex items-center justify-end gap-1.5">
                {isFav && homeTeam.abbrev === favoriteTeam && (
                  <Star className="size-4 shrink-0 fill-amber-400 text-amber-500" />
                )}
                {homeSituationTag && (
                  <Badge
                    variant="warning"
                    className="border border-amber-400/80 bg-[#0b0f17]/90 px-2 py-0 text-xs font-extrabold uppercase tracking-wide text-amber-300 shadow-sm [text-shadow:none]"
                  >
                    {homeSituationTag}
                  </Badge>
                )}
                <span className="truncate text-lg font-black tracking-tight text-white sm:text-2xl">
                  {homeCommon}
                </span>
              </div>
              <div className="text-xs font-semibold text-white/80 tabular-nums sm:text-sm">
                {!upcoming && homeTeam.sog != null
                  ? `SOG ${homeTeam.sog} • `
                  : ""}
                {homeTeam.abbrev}
              </div>
            </div>
          </div>

          {/* Center Floating Frosted Score & Status Pill */}
          <div className="absolute top-1/2 left-1/2 z-10 flex -translate-x-1/2 -translate-y-1/2 items-center gap-3 rounded-xl border border-white/20 bg-[#080c14]/65 px-3.5 py-1.5 shadow-lg backdrop-blur-2xl sm:gap-4 sm:px-5">
            <div className="flex flex-col items-center gap-1">
              <span className="text-3xl font-black leading-none tracking-tight tabular-nums text-white sm:text-4xl">
                {upcoming ? "–" : (awayTeam.score ?? 0)}
              </span>
              <span
                aria-hidden="true"
                className="h-0.5 w-6 rounded-full"
                style={{ backgroundColor: awayColor }}
              />
            </div>

            <button
              type="button"
              onClick={() => onOpenFullModal(activeGame)}
              title="Open full game summary"
              className="cursor-pointer touch-manipulation rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {live ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-live px-3 py-1 text-xs font-extrabold uppercase text-white sm:text-sm">
                  <span
                    aria-hidden="true"
                    className="size-1.5 rounded-full bg-white animate-pulse motion-reduce:animate-none"
                  />
                  {statusLabel}
                </span>
              ) : (
                <span className="inline-flex rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase text-white sm:text-sm">
                  {statusLabel}
                </span>
              )}
            </button>

            <div className="flex flex-col items-center gap-1">
              <span className="text-3xl font-black leading-none tracking-tight tabular-nums text-white sm:text-4xl">
                {upcoming ? "–" : (homeTeam.score ?? 0)}
              </span>
              <span
                aria-hidden="true"
                className="h-0.5 w-6 rounded-full"
                style={{ backgroundColor: homeColor }}
              />
            </div>
          </div>
        </div>

        {/* Subtle 25s Auto-Cycle Progress Indicator */}
        {isAutoCycling && (
          <div className="h-0.5 w-full overflow-hidden bg-black/40">
            <div
              key={`${activeGame.id}-${safeIndex}`}
              className="h-full w-full origin-center bg-white/70 motion-reduce:animate-none"
              style={{
                animation: `toast-timer-shrink ${SPOTLIGHT_CYCLE_MS}ms linear forwards`,
              }}
            />
          </div>
        )}
      </div>

      {/* Full-Height 3-Panel Desk Grid */}
      {detailsLoading ? (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-1.5 lg:grid-cols-3">
          <Skeleton className="min-h-52 w-full rounded-xl" />
          <Skeleton className="min-h-52 w-full rounded-xl" />
          <Skeleton className="min-h-52 w-full rounded-xl" />
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-1.5 lg:grid-cols-[28fr_36fr_36fr]">
          {/* Panel 1: Unified Ice & Linescore Card */}
          <Card className="flex min-h-0 flex-col overflow-hidden">
            <div
              className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-border px-3.5 text-sm"
              style={{
                backgroundImage: `linear-gradient(90deg, ${awayColor}1f 0%, transparent 40%, transparent 60%, ${homeColor}1f 100%)`,
              }}
            >
              <span className="font-extrabold tracking-tight text-foreground">
                {shotMarkers.length > 0 ? "Shot Map" : "Linescore"}
              </span>
              <div className="flex items-center gap-2.5 text-[0.6875rem] font-bold tabular-nums">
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

            {shotMarkers.length > 0 && (
              <div className="flex shrink-0 items-center justify-center bg-muted/25 p-2">
                <NhlRinkSvg
                  ariaLabel="Compact live shot map"
                  centerLogo={getTeamLogoUrl(homeTeam.abbrev, "light") || homeLogo}
                  leftBoardLabel={awayTeam.abbrev}
                  rightBoardLabel={homeTeam.abbrev}
                  className="w-full"
                >
                  {shotMarkers.map((m) => {
                    const fill = m.isAway ? awayColor : homeColor;
                    return m.isGoal ? (
                      <g key={m.id} transform={`translate(${m.x}, ${m.y})`}>
                        <circle
                          r={4.5}
                          fill={fill}
                          stroke="#0f172a"
                          strokeOpacity={0.35}
                          strokeWidth={1.35}
                        />
                        <circle
                          r={4.2}
                          fill={fill}
                          stroke="#ffffff"
                          strokeWidth={0.95}
                        />
                        <circle r={1.6} fill="#ffffff" />
                      </g>
                    ) : (
                      <circle
                        key={m.id}
                        cx={m.x}
                        cy={m.y}
                        r={2.4}
                        fill={fill}
                        fillOpacity={0.88}
                        stroke="#0f172a"
                        strokeOpacity={0.28}
                        strokeWidth={0.4}
                      />
                    );
                  })}
                </NhlRinkSvg>
              </div>
            )}

            {!upcoming &&
              (() => {
                const byPeriod =
                  details?.landing?.summary?.linescore?.byPeriod ??
                  details?.rightRail?.linescore?.byPeriod ??
                  [];
                if (byPeriod.length === 0) return null;
                const awayTotal =
                  details?.landing?.summary?.linescore?.totals?.away ??
                  details?.rightRail?.linescore?.totals?.away ??
                  awayTeam.score ??
                  0;
                const homeTotal =
                  details?.landing?.summary?.linescore?.totals?.home ??
                  details?.rightRail?.linescore?.totals?.home ??
                  homeTeam.score ??
                  0;

                return (
                  <div className="min-h-0 flex-1 overflow-y-auto border-t border-border/70 px-3 py-2.5">
                    <table
                      aria-label="Period linescore"
                      className="w-full text-center text-xs tabular-nums"
                    >
                      <thead>
                        <tr className="border-b border-border/60 text-[0.6875rem] font-bold uppercase tracking-wider text-muted-foreground">
                          <th scope="col" className="pb-1.5 text-left">
                            Team
                          </th>
                          {byPeriod.map((p, idx) => (
                            <th key={idx} scope="col" className="pb-1.5">
                              {formatPeriodLabel(p.periodDescriptor, idx + 1, "short")}
                            </th>
                          ))}
                          <th scope="col" className="pb-1.5 text-right text-foreground">
                            T
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/50">
                        {[
                          {
                            team: awayTeam,
                            color: awayColor,
                            total: awayTotal,
                            side: "away" as const,
                          },
                          {
                            team: homeTeam,
                            color: homeColor,
                            total: homeTotal,
                            side: "home" as const,
                          },
                        ].map(({ team, color, total, side }) => (
                          <tr key={side}>
                            <th scope="row" className="py-2 text-left font-bold text-foreground">
                              <span className="inline-flex items-center gap-2">
                                <span
                                  aria-hidden="true"
                                  className="h-3.5 w-1 rounded-full"
                                  style={{ backgroundColor: color }}
                                />
                                <Image
                                  unoptimized
                                  src={getTeamLogoUrl(
                                    team.abbrev,
                                    isDark ? "dark" : "light"
                                  )}
                                  alt={team.abbrev}
                                  width={16}
                                  height={16}
                                  className="size-4 shrink-0 object-contain"
                                />
                                <span>{team.abbrev}</span>
                              </span>
                            </th>
                            {byPeriod.map((p, idx) => (
                              <td
                                key={idx}
                                className="py-2 font-medium text-muted-foreground"
                              >
                                {p[side] ?? "—"}
                              </td>
                            ))}
                            <td className="py-2 text-right text-sm font-black text-foreground">
                              {total}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })()}
          </Card>

          {/* Panel 2: Scoring & Live Action Feed */}
          <Card className="flex min-h-0 flex-col overflow-hidden">
            <div
              className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-border px-3.5 text-sm"
              style={{
                backgroundImage: `linear-gradient(90deg, ${awayColor}1f 0%, transparent 40%, transparent 60%, ${homeColor}1f 100%)`,
              }}
            >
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
                <>
                  {recentGoals.slice(0, 5).map(({ goal, periodLabel }, idx) => {
                    const gTeam = getGoalTeamAbbrev(goal) ?? "";
                    const accent =
                      gTeam === awayTeam.abbrev ? awayColor : homeColor;
                    const scorer = getGoalScorerName(goal) ?? "Goal";
                    const headshot = goal.headshot ?? goal.playerHeadshot;
                    const strength =
                      goal.strength && goal.strength !== "ev"
                        ? goal.strength.toUpperCase()
                        : null;
                    const assists = (goal.assists ?? [])
                      .map((a) => a.name?.default ?? a.playerName?.default)
                      .filter(Boolean)
                      .join(", ");
                    const shotType = goal.shotType
                      ? goal.shotType.replaceAll("-", " ")
                      : null;

                    return (
                      <button
                        key={`${goal.eventId ?? idx}-${goal.timeInPeriod ?? idx}`}
                        type="button"
                        onClick={() => onOpenFullModal(activeGame)}
                        style={{
                          backgroundImage: `linear-gradient(90deg, ${accent}22 0%, transparent 58%)`,
                        }}
                        className="flex w-full touch-manipulation items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:brightness-110"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <Avatar
                            className="size-12 shrink-0 border-2"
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
                            <div className="truncate text-xs font-medium text-muted-foreground tabular-nums">
                              {gTeam} • {periodLabel} {goal.timeInPeriod ?? ""}
                              {assists ? ` • ${assists}` : ""}
                              {shotType ? ` (${shotType})` : ""}
                            </div>
                          </div>
                        </div>

                        {goal.awayScore != null && goal.homeScore != null && (
                          <span
                            style={{
                              borderColor: `${accent}55`,
                              backgroundColor: `${accent}1c`,
                            }}
                            className="shrink-0 rounded-md border px-2.5 py-0.5 text-base font-black tabular-nums text-foreground"
                          >
                            {goal.awayScore}–{goal.homeScore}
                          </span>
                        )}
                      </button>
                    );
                  })}

                  {recentGoals.length <= 3 && recentPlays.length > 0 && (
                    <>
                      <div className="bg-muted/30 px-4 py-1.5 text-[0.6875rem] font-bold uppercase tracking-wider text-muted-foreground">
                        Recent Action
                      </div>
                      {recentPlays
                        .slice(0, Math.max(2, 4 - recentGoals.length))
                        .map((p) => {
                          const pAccent =
                            p.teamAbbrev === awayTeam.abbrev
                              ? awayColor
                              : p.teamAbbrev === homeTeam.abbrev
                                ? homeColor
                                : "#525252";
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => onOpenFullModal(activeGame)}
                              style={{
                                backgroundImage: `linear-gradient(90deg, ${pAccent}18 0%, transparent 50%)`,
                              }}
                              className="flex w-full touch-manipulation items-center justify-between gap-3 px-4 py-2 text-left transition-colors hover:bg-muted/40"
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                {p.teamAbbrev && (
                                  <Image
                                    unoptimized
                                    src={getTeamLogoUrl(
                                      p.teamAbbrev,
                                      isDark ? "dark" : "light"
                                    )}
                                    alt={p.teamAbbrev}
                                    width={20}
                                    height={20}
                                    className="size-5 shrink-0 object-contain"
                                  />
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
                          );
                        })}
                    </>
                  )}
                </>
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
                        <Image
                          unoptimized
                          src={getTeamLogoUrl(
                            p.teamAbbrev,
                            isDark ? "dark" : "light"
                          )}
                          alt={p.teamAbbrev}
                          width={24}
                          height={24}
                          className="size-6 shrink-0 object-contain"
                        />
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

          {/* Panel 3: Club-Branded Live Game Stats */}
          <Card className="flex min-h-0 flex-col overflow-hidden">
            <div
              className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-border px-3.5 text-sm"
              style={{
                backgroundImage: `linear-gradient(90deg, ${awayColor}26 0%, transparent 40%, transparent 60%, ${homeColor}26 100%)`,
              }}
            >
              <span className="inline-flex items-center gap-1.5 font-extrabold text-foreground">
                <Image
                  unoptimized
                  src={getTeamLogoUrl(
                    awayTeam.abbrev,
                    isDark ? "dark" : "light"
                  )}
                  alt={awayTeam.abbrev}
                  width={20}
                  height={20}
                  className="size-5 shrink-0 object-contain"
                />
                <span>{awayTeam.abbrev}</span>
              </span>
              <span className="text-sm font-bold text-muted-foreground">
                Game Stats
              </span>
              <span className="inline-flex items-center gap-1.5 font-extrabold text-foreground">
                <span>{homeTeam.abbrev}</span>
                <Image
                  unoptimized
                  src={getTeamLogoUrl(
                    homeTeam.abbrev,
                    isDark ? "dark" : "light"
                  )}
                  alt={homeTeam.abbrev}
                  width={20}
                  height={20}
                  className="size-5 shrink-0 object-contain"
                />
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
                  const awayPct =
                    total > 0 ? Math.max(8, Math.min(92, (aNum / total) * 100)) : 0;
                  const awayLeads = aNum > hNum;
                  const homeLeads = hNum > aNum;

                  return (
                    <div key={row.category} className="space-y-1.5">
                      <div className="flex items-center justify-between tabular-nums">
                        <span className="inline-flex items-center gap-1.5">
                          {awayLeads && (
                            <span
                              aria-hidden="true"
                              className="size-1.5 rounded-full"
                              style={{ backgroundColor: awayColor }}
                            />
                          )}
                          <span
                            className={cn(
                              "text-base sm:text-lg",
                              awayLeads || aNum === hNum
                                ? "font-black text-foreground"
                                : "font-semibold text-muted-foreground"
                            )}
                          >
                            {formatStatDisplay(row.category, row.awayValue)}
                          </span>
                        </span>
                        <span className="text-xs font-semibold text-muted-foreground sm:text-sm">
                          {STAT_META[row.category] ?? row.category}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className={cn(
                              "text-base sm:text-lg",
                              homeLeads || aNum === hNum
                                ? "font-black text-foreground"
                                : "font-semibold text-muted-foreground"
                            )}
                          >
                            {formatStatDisplay(row.category, row.homeValue)}
                          </span>
                          {homeLeads && (
                            <span
                              aria-hidden="true"
                              className="size-1.5 rounded-full"
                              style={{ backgroundColor: homeColor }}
                            />
                          )}
                        </span>
                      </div>
                      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted/70">
                        {total > 0 && (
                          <>
                            <div
                              className="h-full transition-all duration-300"
                              style={{
                                width: `${awayPct}%`,
                                backgroundColor: awayColor,
                              }}
                            />
                            <div className="w-0.5 shrink-0 bg-card" />
                            <div
                              className="h-full flex-1 transition-all duration-300"
                              style={{ backgroundColor: homeColor }}
                            />
                          </>
                        )}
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
              className="h-10 w-full shrink-0 cursor-pointer touch-manipulation bg-muted/25 text-center text-sm font-bold text-primary transition-colors hover:bg-muted/50"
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
            onAutoCycleChange?.(false);
          }}
        />
      )}
    </div>
  );
}
