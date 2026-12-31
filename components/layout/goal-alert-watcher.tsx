"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import useSWR from "swr";
import { ArrowRight, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { scoresKey } from "@/lib/cacheKeys";
import { jsonFetcher } from "@/lib/fetcher";
import {
  playGoalChime,
  TEST_GOAL_ALERT_EVENT,
  useGoalAlertsConfig,
} from "@/lib/goal-alerts";
import { getGoalTeamAbbrev, getTeamSituationTag } from "@/lib/game-helpers";
import type { NhlGoal, NhlScoreboardGame, NhlScoreboardResponse } from "@/lib/nhl";
import {
  getContrastTextColor,
  getTeamBarColor,
  getTeamLogoUrl,
} from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";

const GOAL_TOAST_DURATION_MS = 12_000;

interface GoalAlertToast {
  uid: string;
  gameId: number | null;
  scoringTeamAbbrev: string;
  awayAbbrev: string;
  homeAbbrev: string;
  awayScore: number;
  homeScore: number;
  scorerName: string;
  assistsText: string | null;
  periodClock: string | null;
  strength: string | null;
  kind?: "goal" | "ot" | "close" | "pp";
  badgeLabel?: string;
  isTest?: boolean;
}

function parseClockSeconds(clock: string | undefined): number | null {
  if (!clock) return null;
  const parts = clock.trim().split(":");
  if (parts.length !== 2) return null;
  const mins = Number(parts[0]);
  const secs = Number(parts[1]);
  if (!Number.isFinite(mins) || !Number.isFinite(secs)) return null;
  return mins * 60 + secs;
}

function buildGoalKey(goal: NhlGoal, fallbackIdx: number): string {
  const period = goal.periodDescriptor?.number ?? goal.period ?? "";
  return `${goal.eventId ?? ""}-${period}-${goal.timeInPeriod ?? ""}-${getGoalTeamAbbrev(goal)}-${goal.playerId ?? fallbackIdx}`;
}

function getScorerName(goal: NhlGoal | undefined, fallbackTeam: string): string {
  if (!goal) return `${fallbackTeam} Goal`;
  const combined = [goal.firstName?.default, goal.lastName?.default]
    .filter(Boolean)
    .join(" ")
    .trim();
  if (combined) return combined;
  return goal.name?.default ?? goal.scorer?.default ?? `${fallbackTeam} Goal`;
}

function getAssistsText(goal: NhlGoal | undefined): string | null {
  if (!goal?.assists || goal.assists.length === 0) return null;
  const names = goal.assists
    .map((a) => a.name?.default ?? a.playerName?.default ?? "")
    .filter(Boolean);
  return names.length > 0 ? `Assists: ${names.join(", ")}` : null;
}

function formatPeriodClock(goal: NhlGoal | undefined, game: NhlScoreboardGame): string | null {
  const periodNum = goal?.periodDescriptor?.number ?? goal?.period ?? game.periodDescriptor?.number;
  const periodType = goal?.periodDescriptor?.periodType ?? game.periodDescriptor?.periodType;
  const time = goal?.timeInPeriod ?? game.clock?.timeRemaining;
  let periodLabel = "";
  if (periodType === "OT") periodLabel = "OT";
  else if (periodType === "SO") periodLabel = "SO";
  else if (periodNum === 1) periodLabel = "1st";
  else if (periodNum === 2) periodLabel = "2nd";
  else if (periodNum === 3) periodLabel = "3rd";
  else if (periodNum && periodNum > 3) periodLabel = `${periodNum - 3}OT`;

  if (periodLabel && time) return `${periodLabel} • ${time}`;
  return periodLabel || time || null;
}

export function GoalAlertWatcher() {
  const config = useGoalAlertsConfig();
  const isDark = useIsDarkTheme();
  const [toasts, setToasts] = useState<GoalAlertToast[]>([]);

  const prevScoresRef = useRef<Map<number, { away: number; home: number }>>(
    new Map()
  );
  const seenGoalsRef = useRef<Map<number, Set<string>>>(new Map());
  const seenSpecialRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);
  const timersRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const handle of timers.values()) {
        window.clearTimeout(handle);
      }
      timers.clear();
    };
  }, []);

  const dismissToast = useCallback((uid: string) => {
    const handle = timersRef.current.get(uid);
    if (handle != null) {
      window.clearTimeout(handle);
      timersRef.current.delete(uid);
    }
    setToasts((prev) => prev.filter((t) => t.uid !== uid));
  }, []);

  const pushToast = useCallback(
    (toast: GoalAlertToast) => {
      setToasts((prev) => [toast, ...prev].slice(0, 3));
      const handle = window.setTimeout(() => {
        timersRef.current.delete(toast.uid);
        setToasts((prev) => prev.filter((t) => t.uid !== toast.uid));
      }, GOAL_TOAST_DURATION_MS);
      timersRef.current.set(toast.uid, handle);

      if (config.soundEnabled) {
        playGoalChime();
      }

      if (
        !toast.isTest &&
        config.browserNotify &&
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        try {
          const prefix = toast.badgeLabel ?? `GOAL! ${toast.scoringTeamAbbrev}`;
          new Notification(
            `${prefix} — ${toast.scorerName}`,
            {
              body: `${toast.awayAbbrev} ${toast.awayScore} – ${toast.homeScore} ${toast.homeAbbrev}${
                toast.periodClock ? ` (${toast.periodClock})` : ""
              }`,
            }
          );
        } catch {
          // Ignore browser notification errors
        }
      }
    },
    [config.browserNotify, config.soundEnabled]
  );

  // Listen for "Test Alert" events from the header popover
  useEffect(() => {
    const onTest = (event: Event) => {
      const detail = (event as CustomEvent<{ teamFilter?: string | null }>)
        .detail;
      const team = detail?.teamFilter ?? "EDM";
      const opp = team === "COL" ? "DAL" : "COL";
      pushToast({
        uid: `test-${Date.now()}`,
        gameId: null,
        scoringTeamAbbrev: team,
        awayAbbrev: team,
        homeAbbrev: opp,
        awayScore: 3,
        homeScore: 2,
        scorerName: "Sample Goal Alert",
        assistsText: "Live score updates will appear here automatically",
        periodClock: "3rd • 14:22",
        strength: "PP",
        isTest: true,
      });
    };

    window.addEventListener(TEST_GOAL_ALERT_EVENT, onTest);
    return () => window.removeEventListener(TEST_GOAL_ALERT_EVENT, onTest);
  }, [pushToast]);

  // Reset baseline snapshot when toggled off
  useEffect(() => {
    if (!config.enabled) {
      prevScoresRef.current.clear();
      seenGoalsRef.current.clear();
      seenSpecialRef.current.clear();
      initializedRef.current = false;
    }
  }, [config.enabled]);

  // Poll live scores ONLY while user has opted into Live Goal Alerts
  const { data } = useSWR<NhlScoreboardResponse>(
    config.enabled ? scoresKey(null) : null,
    jsonFetcher,
    {
      refreshInterval: (latest) => {
        const hasLive = (latest?.games ?? []).some(
          (g) => g.gameState === "LIVE" || g.gameState === "CRIT"
        );
        return hasLive ? 15000 : 60000;
      },
      revalidateOnFocus: true,
    }
  );

  useEffect(() => {
    if (!config.enabled || !data?.games) return;

    if (!initializedRef.current) {
      const initialMap = new Map<number, { away: number; home: number }>();
      const initialSeen = new Map<number, Set<string>>();
      const initialSpecial = new Set<string>();
      for (const game of data.games) {
        initialMap.set(game.id, {
          away: game.awayTeam.score ?? 0,
          home: game.homeTeam.score ?? 0,
        });
        initialSeen.set(
          game.id,
          new Set((game.goals ?? []).map((g, idx) => buildGoalKey(g, idx)))
        );
        const pType = game.periodDescriptor?.periodType;
        if (pType === "OT" || pType === "SO") {
          initialSpecial.add(`ot-${game.id}-${pType}`);
        }
        const remSecs = parseClockSeconds(game.clock?.timeRemaining);
        if (
          game.periodDescriptor?.number === 3 &&
          Math.abs((game.awayTeam.score ?? 0) - (game.homeTeam.score ?? 0)) <= 1 &&
          remSecs != null &&
          remSecs <= 300
        ) {
          initialSpecial.add(`close-${game.id}`);
        }
        if (game.situation?.situationCode) {
          const pNum = game.periodDescriptor?.number ?? 0;
          if (getTeamSituationTag(game.situation, "away") === "PP") {
            initialSpecial.add(
              `pp-${game.id}-${pNum}-away-${game.situation.situationCode}`
            );
          }
          if (getTeamSituationTag(game.situation, "home") === "PP") {
            initialSpecial.add(
              `pp-${game.id}-${pNum}-home-${game.situation.situationCode}`
            );
          }
        }
      }
      prevScoresRef.current = initialMap;
      seenGoalsRef.current = initialSeen;
      seenSpecialRef.current = initialSpecial;
      initializedRef.current = true;
      return;
    }

    const nextMap = new Map(prevScoresRef.current);
    const nextSeen = new Map(seenGoalsRef.current);

    for (const game of data.games) {
      const awayScore = game.awayTeam.score ?? 0;
      const homeScore = game.homeTeam.score ?? 0;
      const prev = prevScoresRef.current.get(game.id);
      nextMap.set(game.id, { away: awayScore, home: homeScore });

      const prevGoalSet = nextSeen.get(game.id) ?? new Set<string>();
      const updatedGoalSet = new Set(prevGoalSet);
      const newGoals: NhlGoal[] = [];
      (game.goals ?? []).forEach((g, idx) => {
        const key = buildGoalKey(g, idx);
        if (!prevGoalSet.has(key)) {
          updatedGoalSet.add(key);
          newGoals.push(g);
        }
      });
      nextSeen.set(game.id, updatedGoalSet);

      if (!prev) continue;

      const awayIncreased = awayScore > prev.away;
      const homeIncreased = homeScore > prev.home;
      const awayAbbrev = game.awayTeam.abbrev.toUpperCase();
      const homeAbbrev = game.homeTeam.abbrev.toUpperCase();
      const matchesTeamFilter =
        !config.teamFilter ||
        awayAbbrev === config.teamFilter ||
        homeAbbrev === config.teamFilter;

      // Special live situation alerts (OT/SO, Close 3rd, Power Play)
      const isLiveNow =
        game.gameState === "LIVE" || game.gameState === "CRIT";
      if (isLiveNow && matchesTeamFilter) {
        const pType = game.periodDescriptor?.periodType;
        const pNum = game.periodDescriptor?.number ?? 0;
        if (config.otAlerts && (pType === "OT" || pType === "SO")) {
          const otKey = `ot-${game.id}-${pType}`;
          if (!seenSpecialRef.current.has(otKey)) {
            seenSpecialRef.current.add(otKey);
            pushToast({
              uid: `${otKey}-${Date.now()}`,
              gameId: game.id,
              scoringTeamAbbrev: config.teamFilter ?? homeAbbrev,
              awayAbbrev,
              homeAbbrev,
              awayScore,
              homeScore,
              scorerName:
                pType === "SO"
                  ? `${awayAbbrev} vs ${homeAbbrev} — Shootout Underway`
                  : `${awayAbbrev} vs ${homeAbbrev} — Overtime Underway`,
              assistsText: "Sudden-death action has started",
              periodClock: formatPeriodClock(undefined, game),
              strength: null,
              kind: "ot",
              badgeLabel: pType === "SO" ? "SHOOTOUT" : "OVERTIME",
            });
          }
        }

        const remSecs = parseClockSeconds(game.clock?.timeRemaining);
        if (
          config.closeGameAlerts &&
          pNum === 3 &&
          Math.abs(awayScore - homeScore) <= 1 &&
          remSecs != null &&
          remSecs <= 300
        ) {
          const closeKey = `close-${game.id}`;
          if (!seenSpecialRef.current.has(closeKey)) {
            seenSpecialRef.current.add(closeKey);
            pushToast({
              uid: `${closeKey}-${Date.now()}`,
              gameId: game.id,
              scoringTeamAbbrev: config.teamFilter ?? homeAbbrev,
              awayAbbrev,
              homeAbbrev,
              awayScore,
              homeScore,
              scorerName: `${awayAbbrev} vs ${homeAbbrev} — One-Goal Game`,
              assistsText: "Under 5:00 remaining in the 3rd period",
              periodClock: formatPeriodClock(undefined, game),
              strength: null,
              kind: "close",
              badgeLabel: "CLOSE 3RD",
            });
          }
        }

        if (config.powerPlayAlerts && game.situation?.situationCode) {
          const ppSides = [
            getTeamSituationTag(game.situation, "away") === "PP"
              ? { side: "away", abbrev: awayAbbrev }
              : null,
            getTeamSituationTag(game.situation, "home") === "PP"
              ? { side: "home", abbrev: homeAbbrev }
              : null,
          ].filter((s): s is { side: string; abbrev: string } => Boolean(s));

          for (const pp of ppSides) {
            if (config.teamFilter && pp.abbrev !== config.teamFilter) continue;
            const ppKey = `pp-${game.id}-${pNum}-${pp.side}-${game.situation.situationCode}`;
            if (!seenSpecialRef.current.has(ppKey)) {
              seenSpecialRef.current.add(ppKey);
              pushToast({
                uid: `${ppKey}-${Date.now()}`,
                gameId: game.id,
                scoringTeamAbbrev: pp.abbrev,
                awayAbbrev,
                homeAbbrev,
                awayScore,
                homeScore,
                scorerName: `${pp.abbrev} on the Power Play`,
                assistsText: null,
                periodClock: formatPeriodClock(undefined, game),
                strength: "PP",
                kind: "pp",
                badgeLabel: `POWER PLAY • ${pp.abbrev}`,
              });
            }
          }
        }
      }

      if (!awayIncreased && !homeIncreased && newGoals.length === 0) continue;

      if (!matchesTeamFilter) {
        continue;
      }

      if (newGoals.length > 0) {
        newGoals.forEach((goal, idx) => {
          const scoringTeamAbbrev = getGoalTeamAbbrev(goal) || (awayIncreased ? awayAbbrev : homeAbbrev);
          const rawStrength = goal.strength?.toUpperCase();
          const strength =
            rawStrength && rawStrength !== "EV" ? rawStrength : null;

          pushToast({
            uid: `${game.id}-${goal.eventId ?? idx}-${awayScore}-${homeScore}-${Date.now()}`,
            gameId: game.id,
            scoringTeamAbbrev,
            awayAbbrev,
            homeAbbrev,
            awayScore,
            homeScore,
            scorerName: getScorerName(goal, scoringTeamAbbrev),
            assistsText: getAssistsText(goal),
            periodClock: formatPeriodClock(goal, game),
            strength,
          });
        });
      } else {
        const sides = [
          awayIncreased ? awayAbbrev : null,
          homeIncreased ? homeAbbrev : null,
        ].filter((s): s is string => Boolean(s));

        for (const scoringTeamAbbrev of sides) {
          pushToast({
            uid: `${game.id}-${scoringTeamAbbrev}-${awayScore}-${homeScore}-${Date.now()}`,
            gameId: game.id,
            scoringTeamAbbrev,
            awayAbbrev,
            homeAbbrev,
            awayScore,
            homeScore,
            scorerName: `${scoringTeamAbbrev} Goal`,
            assistsText: null,
            periodClock: formatPeriodClock(undefined, game),
            strength: null,
          });
        }
      }
    }

    prevScoresRef.current = nextMap;
    seenGoalsRef.current = nextSeen;
  }, [
    config.enabled,
    config.teamFilter,
    config.otAlerts,
    config.closeGameAlerts,
    config.powerPlayAlerts,
    data,
    pushToast,
  ]);

  const pathname = usePathname();
  const isWidget = pathname?.startsWith("/widget") ?? false;

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Live goal notifications"
      style={{ viewTransitionName: "goal-toasts" }}
      className={
        isWidget
          ? "pointer-events-none fixed inset-x-0 bottom-4 z-(--z-tooltip) mx-auto flex w-[min(94vw,36rem)] flex-col gap-3"
          : "pointer-events-none fixed right-3 bottom-3 z-(--z-tooltip) flex w-[calc(100vw-1.5rem)] max-w-sm flex-col gap-2.5 sm:right-5 sm:bottom-5"
      }
    >
        {toasts.map((toast) => {
          const accent = getTeamBarColor(
            toast.scoringTeamAbbrev,
            isDark,
            "#2563eb"
          );
          const logoUrl = getTeamLogoUrl(
            toast.scoringTeamAbbrev,
            isDark ? "dark" : "light"
          );

          if (isWidget) {
            return (
              <div
                key={toast.uid}
                className="pointer-events-auto overflow-hidden rounded-2xl border bg-card shadow-[0_24px_60px_rgba(0,0,0,0.65)] animate-in fade-in slide-in-from-bottom-4 duration-200 dark:bg-[#0c1018]"
                style={{
                  borderColor: `${accent}66`,
                  backgroundImage: `linear-gradient(110deg, ${accent}38 0%, transparent 60%)`,
                }}
              >
                <div className="h-1.5 w-full overflow-hidden bg-muted/60">
                  <div
                    className="h-full w-full origin-center"
                    style={{
                      backgroundColor: accent,
                      animation: `toast-timer-shrink ${GOAL_TOAST_DURATION_MS}ms linear forwards`,
                    }}
                  />
                </div>
                <div className="flex items-center gap-3.5 p-4">
                  <Image
                    unoptimized
                    src={logoUrl}
                    alt={toast.scoringTeamAbbrev}
                    width={56}
                    height={56}
                    className="size-14 shrink-0 object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.45)]"
                  />

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        className="h-6 px-2.5 text-xs font-extrabold uppercase tracking-wide"
                        style={{
                          backgroundColor: accent,
                          color: getContrastTextColor(accent),
                        }}
                      >
                        {toast.badgeLabel ?? `GOAL • ${toast.scoringTeamAbbrev}`}
                      </Badge>
                      {toast.strength && (
                        <Badge variant="secondary" className="h-6 px-2 text-xs">
                          {toast.strength}
                        </Badge>
                      )}
                      {toast.periodClock && (
                        <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                          {toast.periodClock}
                        </span>
                      )}
                    </div>

                    <div className="truncate text-lg font-extrabold tracking-tight text-foreground sm:text-xl">
                      {toast.scorerName}
                    </div>
                    {toast.assistsText && (
                      <div className="truncate text-sm text-muted-foreground">
                        {toast.assistsText}
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5">
                    <div
                      className="rounded-xl border px-3 py-1.5 text-right"
                      style={{
                        borderColor: `${accent}55`,
                        backgroundColor: `${accent}1a`,
                      }}
                    >
                      <div className="text-xl font-black tracking-tight tabular-nums text-foreground sm:text-2xl">
                        {toast.awayAbbrev} {toast.awayScore} – {toast.homeScore}{" "}
                        {toast.homeAbbrev}
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      aria-label="Dismiss goal alert"
                      className="size-11 shrink-0 touch-manipulation p-0"
                      onClick={() => dismissToast(toast.uid)}
                    >
                      <X className="size-5" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          }

          return (
            <div
              key={toast.uid}
              className="pointer-events-auto overflow-hidden rounded-xl border bg-card shadow-2xl animate-in fade-in slide-in-from-bottom-3 duration-200"
              style={{
                borderColor: `${accent}45`,
                backgroundImage: `linear-gradient(110deg, ${accent}22 0%, transparent 55%)`,
              }}
            >
              <div className="h-1 w-full overflow-hidden bg-muted/60">
                <div
                  className="h-full w-full origin-center"
                  style={{
                    backgroundColor: accent,
                    animation: `toast-timer-shrink ${GOAL_TOAST_DURATION_MS}ms linear forwards`,
                  }}
                />
              </div>
              <div className="p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Image
                      unoptimized
                      src={logoUrl}
                      alt={toast.scoringTeamAbbrev}
                      width={28}
                      height={28}
                      className="size-7 shrink-0 object-contain"
                    />
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        className="h-5 px-1.5 text-[0.625rem] font-bold uppercase tracking-wide"
                        style={{
                          backgroundColor: accent,
                          color: getContrastTextColor(accent),
                        }}
                      >
                        {toast.badgeLabel ?? `GOAL • ${toast.scoringTeamAbbrev}`}
                      </Badge>
                      {toast.strength && (
                        <Badge variant="secondary" className="h-5 px-1.5 text-[0.625rem]">
                          {toast.strength}
                        </Badge>
                      )}
                      {toast.periodClock && (
                        <span className="text-[0.6875rem] font-medium text-muted-foreground tabular-nums">
                          {toast.periodClock}
                        </span>
                      )}
                    </div>
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Dismiss goal alert"
                    className="-mr-1 -mt-1 size-6 text-muted-foreground hover:text-foreground"
                    onClick={() => dismissToast(toast.uid)}
                  >
                    <X className="size-3.5" />
                  </Button>
                </div>

                <div className="mt-2 space-y-0.5">
                  <div className="truncate text-sm font-bold text-foreground">
                    {toast.scorerName}
                  </div>
                  {toast.assistsText && (
                    <div className="truncate text-xs text-muted-foreground">
                      {toast.assistsText}
                    </div>
                  )}
                </div>

                <div className="mt-2.5 flex items-center justify-between border-t border-border/60 pt-2 text-xs">
                  <span className="font-bold text-foreground tabular-nums">
                    {toast.awayAbbrev} {toast.awayScore} – {toast.homeScore}{" "}
                    {toast.homeAbbrev}
                  </span>

                  {toast.gameId ? (
                    <Link
                      href={`/game/${toast.gameId}`}
                      onClick={() => dismissToast(toast.uid)}
                      className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                    >
                      Open Game
                      <ArrowRight className="size-3" />
                    </Link>
                  ) : (
                    <span className="text-[0.6875rem] text-muted-foreground">
                      Preview
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
    </div>
  );
}
