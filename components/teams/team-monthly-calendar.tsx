"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import useSWR from "swr";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { TeamLogoBadge } from "@/components/ui/team-logo-badge";
import {
  buildMonthCalendarCells,
  summarizeMonthRecord,
} from "@/lib/calendar-utils";
import { teamMonthScheduleKey } from "@/lib/cacheKeys";
import { jsonFetcher } from "@/lib/fetcher";
import { isGameFinished, isGameLive } from "@/lib/gameStatus";
import type { NhlClubScheduleMonthResponse, NhlScheduleGame } from "@/lib/nhl";
import { getTeamBarColor, type NhlTeam } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

const GAME_TIME_OPTIONS: Intl.DateTimeFormatOptions = {
  hour: "numeric",
  minute: "2-digit",
};

const emptySubscribe = () => () => {};

function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatMonthHeading(yearMonth: string | undefined): string {
  if (!yearMonth) return "Schedule";
  const match = /^(\d{4})-(\d{2})$/.exec(yearMonth);
  if (!match) return yearMonth;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 15));
  return date.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatShortGameDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return isoDate.slice(0, 10);
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  );
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function getOutcomeBadge(
  game: NhlScheduleGame,
  teamAbbrev: string
): { label: string; tone: "win" | "loss" | "otl" } | null {
  if (!isGameFinished(game.gameState)) return null;
  const isHome = game.homeTeam.abbrev?.toUpperCase() === teamAbbrev;
  const teamScore = isHome ? game.homeTeam.score : game.awayTeam.score;
  const oppScore = isHome ? game.awayTeam.score : game.homeTeam.score;
  if (teamScore == null || oppScore == null) return null;

  if (teamScore > oppScore) {
    return { label: `W ${teamScore}–${oppScore}`, tone: "win" };
  }
  const lastPeriod = game.gameOutcome?.lastPeriodType;
  if (lastPeriod === "OT" || lastPeriod === "SO") {
    return { label: `OTL ${teamScore}–${oppScore}`, tone: "otl" };
  }
  return { label: `L ${teamScore}–${oppScore}`, tone: "loss" };
}

export function TeamMonthlyCalendar({ team }: { team: NhlTeam }) {
  const isDark = useIsDarkTheme();
  const [selectedMonth, setSelectedMonth] = useState<string>("now");
  const todayIso = useSyncExternalStore(
    emptySubscribe,
    getLocalTodayIso,
    () => null
  );
  const teamBarColor = getTeamBarColor(team.abbrev, isDark);

  const { data, isLoading, error } = useSWR<NhlClubScheduleMonthResponse>(
    teamMonthScheduleKey(team.abbrev, selectedMonth),
    jsonFetcher,
    {
      revalidateOnFocus: false,
      dedupingInterval: 30000,
    }
  );

  const activeYearMonth = useMemo(() => {
    if (data?.currentMonth) return data.currentMonth;
    if (selectedMonth !== "now") return selectedMonth;
    const now = new Date();
    return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  }, [data?.currentMonth, selectedMonth]);

  const games = useMemo(() => data?.games ?? [], [data?.games]);
  const cells = useMemo(
    () => buildMonthCalendarCells(activeYearMonth, games),
    [activeYearMonth, games]
  );
  const summary = useMemo(
    () => summarizeMonthRecord(team.abbrev, games),
    [team.abbrev, games]
  );

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <CalendarDays className="size-4 text-primary" aria-hidden="true" />
            <CardTitle className="text-lg font-extrabold tracking-tight">
              {formatMonthHeading(activeYearMonth)}
            </CardTitle>
            {summary.gp > 0 && (
              <Badge variant="outline" className="font-bold tabular-nums">
                {summary.wins}-{summary.losses}-{summary.otLosses}
              </Badge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="font-medium tabular-nums">
              {games.length} {games.length === 1 ? "Game" : "Games"}
            </span>
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <span
                aria-hidden="true"
                className="size-2.5 rounded-full"
                style={{ backgroundColor: teamBarColor }}
              />
              Home ({summary.homeGames})
            </span>
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <span
                aria-hidden="true"
                className="size-2.5 rounded-full bg-muted-foreground/45"
              />
              Away ({summary.awayGames})
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="xs"
            aria-label="Previous month"
            disabled={!data?.previousMonth}
            onClick={() => {
              if (data?.previousMonth) setSelectedMonth(data.previousMonth);
            }}
          >
            <ChevronLeft className="size-3.5" />
            Prev
          </Button>
          <Button
            type="button"
            variant={selectedMonth === "now" ? "secondary" : "outline"}
            size="xs"
            onClick={() => setSelectedMonth("now")}
          >
            Current
          </Button>
          <Button
            type="button"
            variant="outline"
            size="xs"
            aria-label="Next month"
            disabled={!data?.nextMonth}
            onClick={() => {
              if (data?.nextMonth) setSelectedMonth(data.nextMonth);
            }}
          >
            Next
            <ChevronRight className="size-3.5" />
          </Button>
        </div>
      </CardHeader>

      <Separator />

      <CardContent className="p-0">
        {isLoading ? (
          <div className="p-4">
            <Skeleton className="h-96 w-full rounded-xl" />
          </div>
        ) : error ? (
          <p className="py-10 text-center text-xs text-muted-foreground">
            Unable to load monthly schedule for {team.fullName}.
          </p>
        ) : (
          <>
            {/* Desktop 7-column unified hairline calendar */}
            <div className="hidden md:block">
              <div className="grid grid-cols-7 border-b border-border bg-muted/40 text-center text-[0.6875rem] font-semibold uppercase tracking-wider text-muted-foreground">
                {WEEKDAYS.map((day) => (
                  <div key={day} className="py-2">
                    {day}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-px bg-border/70">
                {cells.map((cell, idx) => {
                  if (!cell.date || cell.dayNumber == null) {
                    return (
                      <div
                        key={`blank-${idx}`}
                        className="min-h-32 bg-muted/25 dark:bg-muted/15"
                      />
                    );
                  }

                  const isToday = todayIso === cell.date;
                  const primaryGame = cell.games[0] ?? null;

                  if (!primaryGame) {
                    return (
                      <div
                        key={cell.date}
                        className={cn(
                          "flex min-h-32 flex-col justify-between bg-card/75 p-2.5 dark:bg-card/55",
                          isToday && "ring-1 ring-inset ring-primary/60"
                        )}
                      >
                        <span
                          className={cn(
                            "inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
                            isToday
                              ? "bg-primary font-bold text-primary-foreground"
                              : "text-muted-foreground/70"
                          )}
                        >
                          {cell.dayNumber}
                        </span>
                      </div>
                    );
                  }

                  const isHome =
                    primaryGame.homeTeam.abbrev?.toUpperCase() === team.abbrev;
                  const opponent = isHome
                    ? primaryGame.awayTeam
                    : primaryGame.homeTeam;
                  const outcome = getOutcomeBadge(primaryGame, team.abbrev);
                  const live = isGameLive(primaryGame.gameState);
                  const oppAbbrev = opponent.abbrev ?? "NHL";
                  const oppName = opponent.commonName?.default ?? "";

                  return (
                    <Link
                      key={cell.date}
                      href={`/game/${primaryGame.id}`}
                      aria-label={`${formatShortGameDate(cell.date)}: ${team.abbrev} ${
                        isHome ? "vs" : "at"
                      } ${oppAbbrev}${outcome ? ` (${outcome.label})` : ""}`}
                      style={{
                        ...(isHome ? { borderLeftColor: teamBarColor } : {}),
                        ...(isHome && isDark
                          ? {
                              backgroundImage: `linear-gradient(135deg, ${teamBarColor}20 0%, transparent 65%)`,
                            }
                          : {}),
                      }}
                      className={cn(
                        "group flex min-h-32 flex-col justify-between bg-card p-2.5 transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                        isHome && "border-l-3",
                        isToday && "ring-1 ring-inset ring-primary/60"
                      )}
                    >
                      {/* Top row: Day number + HOME / AWAY tag */}
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={cn(
                            "inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
                            isToday
                              ? "bg-primary font-bold text-primary-foreground"
                              : "text-muted-foreground"
                          )}
                        >
                          {cell.dayNumber}
                        </span>
                        <span
                          className={cn(
                            "text-[0.625rem] font-extrabold uppercase tracking-wider",
                            !isHome && "text-muted-foreground"
                          )}
                          style={isHome ? { color: teamBarColor } : undefined}
                        >
                          {isHome ? "HOME" : "AWAY"}
                        </span>
                      </div>

                      {/* Center: Crest + Opponent */}
                      <div className="flex flex-col items-center gap-1 py-1 text-center">
                        <TeamLogoBadge abbrev={oppAbbrev} size="md" />
                        <div className="flex items-baseline gap-1 text-xs">
                          <span className="font-medium text-muted-foreground">
                            {isHome ? "vs" : "@"}
                          </span>
                          <span className="font-extrabold tracking-tight text-foreground group-hover:text-primary">
                            {oppAbbrev}
                          </span>
                        </div>
                        {oppName && (
                          <span className="max-w-full truncate text-[0.6875rem] text-muted-foreground">
                            {oppName}
                          </span>
                        )}
                      </div>

                      {/* Bottom: Outcome / Live / Start time */}
                      <div className="flex justify-center">
                        {live ? (
                          <Badge
                            variant="live-solid"
                            className="px-2 py-0 text-[0.625rem]"
                          >
                            LIVE
                          </Badge>
                        ) : outcome ? (
                          <Badge
                            variant={
                              outcome.tone === "win"
                                ? "success"
                                : outcome.tone === "otl"
                                  ? "warning"
                                  : "destructive"
                            }
                            className="px-2 py-0 text-[0.625rem] font-bold tabular-nums"
                          >
                            {outcome.label}
                          </Badge>
                        ) : primaryGame.startTimeUTC ? (
                          <span className="text-[0.6875rem] font-semibold tabular-nums text-muted-foreground">
                            <LocalDateTime
                              iso={primaryGame.startTimeUTC}
                              options={GAME_TIME_OPTIONS}
                            />
                          </span>
                        ) : null}
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Mobile agenda list */}
            <div className="divide-y divide-border/70 md:hidden">
              {games.length === 0 ? (
                <p className="py-10 text-center text-xs text-muted-foreground">
                  No games scheduled in this month.
                </p>
              ) : (
                games.map((game) => {
                  const isHome =
                    game.homeTeam.abbrev?.toUpperCase() === team.abbrev;
                  const opponent = isHome ? game.awayTeam : game.homeTeam;
                  const outcome = getOutcomeBadge(game, team.abbrev);
                  const live = isGameLive(game.gameState);
                  const isToday = todayIso === game.gameDate.slice(0, 10);

                  return (
                    <Link
                      key={game.id}
                      href={`/game/${game.id}`}
                      style={isHome ? { borderLeftColor: teamBarColor } : undefined}
                      className={cn(
                        "flex items-center justify-between gap-3 px-4 py-3 text-xs transition-colors hover:bg-muted/40",
                        isHome && "border-l-3",
                        isToday && "bg-primary/5"
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={cn(
                            "w-12 shrink-0 font-semibold tabular-nums",
                            isToday ? "text-primary" : "text-muted-foreground"
                          )}
                        >
                          {formatShortGameDate(game.gameDate)}
                        </span>
                        <span className="w-5 text-[0.6875rem] font-bold uppercase text-muted-foreground">
                          {isHome ? "vs" : "@"}
                        </span>
                        <TeamLogoBadge abbrev={opponent.abbrev} size="sm" />
                        <div className="min-w-0">
                          <span className="font-bold text-foreground">
                            {opponent.abbrev}
                          </span>
                          {opponent.commonName?.default && (
                            <span className="ml-1.5 hidden truncate text-muted-foreground sm:inline">
                              {opponent.commonName.default}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="shrink-0">
                        {live ? (
                          <Badge variant="live-solid" className="text-[0.625rem]">
                            LIVE
                          </Badge>
                        ) : outcome ? (
                          <Badge
                            variant={
                              outcome.tone === "win"
                                ? "success"
                                : outcome.tone === "otl"
                                  ? "warning"
                                  : "destructive"
                            }
                            className="text-[0.625rem] font-bold tabular-nums"
                          >
                            {outcome.label}
                          </Badge>
                        ) : game.startTimeUTC ? (
                          <span className="font-medium tabular-nums text-muted-foreground">
                            <LocalDateTime
                              iso={game.startTimeUTC}
                              options={GAME_TIME_OPTIONS}
                            />
                          </span>
                        ) : null}
                      </div>
                    </Link>
                  );
                })
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
