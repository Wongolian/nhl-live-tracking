"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import useSWR from "swr";
import { ArrowRight, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { scoresKey } from "@/lib/cacheKeys";
import { jsonFetcher } from "@/lib/fetcher";
import {
  TEST_GOAL_ALERT_EVENT,
  useGoalAlertsConfig,
} from "@/lib/goal-alerts";
import type { NhlGoal, NhlScoreboardGame, NhlScoreboardResponse } from "@/lib/nhl";
import { getTeamLogoUrl, getTeamPrimaryColor } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";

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
  isTest?: boolean;
}

function getGoalTeamAbbrev(goal: NhlGoal): string {
  if (!goal.teamAbbrev) return "";
  if (typeof goal.teamAbbrev === "string") return goal.teamAbbrev.toUpperCase();
  return (goal.teamAbbrev.default ?? "").toUpperCase();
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
  const initializedRef = useRef(false);

  const dismissToast = useCallback((uid: string) => {
    setToasts((prev) => prev.filter((t) => t.uid !== uid));
  }, []);

  const pushToast = useCallback(
    (toast: GoalAlertToast) => {
      setToasts((prev) => [toast, ...prev].slice(0, 3));
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.uid !== toast.uid));
      }, 12000);

      if (
        !toast.isTest &&
        config.browserNotify &&
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        try {
          new Notification(
            `GOAL! ${toast.scoringTeamAbbrev} — ${toast.scorerName}`,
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
    [config.browserNotify]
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
      for (const game of data.games) {
        initialMap.set(game.id, {
          away: game.awayTeam.score ?? 0,
          home: game.homeTeam.score ?? 0,
        });
      }
      prevScoresRef.current = initialMap;
      initializedRef.current = true;
      return;
    }

    const nextMap = new Map(prevScoresRef.current);

    for (const game of data.games) {
      const awayScore = game.awayTeam.score ?? 0;
      const homeScore = game.homeTeam.score ?? 0;
      const prev = prevScoresRef.current.get(game.id);
      nextMap.set(game.id, { away: awayScore, home: homeScore });

      if (!prev) continue;

      const awayIncreased = awayScore > prev.away;
      const homeIncreased = homeScore > prev.home;
      if (!awayIncreased && !homeIncreased) continue;

      const awayAbbrev = game.awayTeam.abbrev.toUpperCase();
      const homeAbbrev = game.homeTeam.abbrev.toUpperCase();
      if (
        config.teamFilter &&
        awayAbbrev !== config.teamFilter &&
        homeAbbrev !== config.teamFilter
      ) {
        continue;
      }

      const scoringTeamAbbrev = awayIncreased ? awayAbbrev : homeAbbrev;
      const matchingGoal = [...(game.goals ?? [])]
        .reverse()
        .find((g) => getGoalTeamAbbrev(g) === scoringTeamAbbrev);

      const rawStrength = matchingGoal?.strength?.toUpperCase();
      const strength =
        rawStrength && rawStrength !== "EV" ? rawStrength : null;

      pushToast({
        uid: `${game.id}-${awayScore}-${homeScore}-${Date.now()}`,
        gameId: game.id,
        scoringTeamAbbrev,
        awayAbbrev,
        homeAbbrev,
        awayScore,
        homeScore,
        scorerName: getScorerName(matchingGoal, scoringTeamAbbrev),
        assistsText: getAssistsText(matchingGoal),
        periodClock: formatPeriodClock(matchingGoal, game),
        strength,
      });
    }

    prevScoresRef.current = nextMap;
  }, [config.enabled, config.teamFilter, data, pushToast]);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Live goal notifications"
      className="pointer-events-none fixed right-3 bottom-3 z-50 flex w-[calc(100vw-1.5rem)] max-w-sm flex-col gap-2.5 sm:right-5 sm:bottom-5"
    >
      {toasts.map((toast) => {
        const accent = getTeamPrimaryColor(toast.scoringTeamAbbrev, "#2563eb");
        const logo = getTeamLogoUrl(
          toast.scoringTeamAbbrev,
          isDark ? "dark" : "light"
        );

        return (
          <div
            key={toast.uid}
            className="pointer-events-auto overflow-hidden rounded-xl border border-border bg-card/95 shadow-lg backdrop-blur-md animate-in fade-in slide-in-from-bottom-3 duration-200"
            style={{
              borderLeftWidth: "4px",
              borderLeftColor: accent,
            }}
          >
            <div className="p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <Image
                    src={logo}
                    alt=""
                    width={24}
                    height={24}
                    unoptimized
                    className="size-6 shrink-0 object-contain"
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge
                      className="h-5 px-1.5 text-[10px] font-bold uppercase tracking-wide text-white"
                      style={{ backgroundColor: accent }}
                    >
                      GOAL • {toast.scoringTeamAbbrev}
                    </Badge>
                    {toast.strength && (
                      <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">
                        {toast.strength}
                      </Badge>
                    )}
                    {toast.periodClock && (
                      <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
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
                  <span className="text-[11px] text-muted-foreground">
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
