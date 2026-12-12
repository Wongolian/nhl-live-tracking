"use client";

import { useMemo, useState } from "react";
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
    return { label: `W ${teamScore}-${oppScore}`, tone: "win" };
  }
  const lastPeriod = game.gameOutcome?.lastPeriodType;
  if (lastPeriod === "OT" || lastPeriod === "SO") {
    return { label: `OTL ${teamScore}-${oppScore}`, tone: "otl" };
  }
  return { label: `L ${teamScore}-${oppScore}`, tone: "loss" };
}

export function TeamMonthlyCalendar({ team }: { team: NhlTeam }) {
  const isDark = useIsDarkTheme();
  const [selectedMonth, setSelectedMonth] = useState<string>("now");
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
      <div className="h-1 w-full" style={{ backgroundColor: teamBarColor }} />
      <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <CalendarDays className="size-4 text-primary" />
            <CardTitle className="text-base">
              {formatMonthHeading(activeYearMonth)}
            </CardTitle>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <Badge variant="secondary" className="tabular-nums">
              {games.length} {games.length === 1 ? "Game" : "Games"}
            </Badge>
            {summary.gp > 0 && (
              <Badge variant="outline" className="font-bold tabular-nums">
                {summary.wins}-{summary.losses}-{summary.otLosses}
              </Badge>
            )}
            <Badge variant="outline" className="tabular-nums text-muted-foreground">
              {summary.homeGames}H / {summary.awayGames}A
            </Badge>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="xs"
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
            {/* Desktop 7-column calendar */}
            <div className="hidden md:block">
              <div className="grid grid-cols-7 border-b border-border bg-muted/35 text-center text-[0.6875rem] font-semibold uppercase tracking-wider text-muted-foreground">
                {WEEKDAYS.map((day) => (
                  <div key={day} className="py-2">
                    {day}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 divide-x divide-y divide-border/70">
                {cells.map((cell, idx) => {
                  if (!cell.date || cell.dayNumber == null) {
                    return (
                      <div
                        key={`blank-${idx}`}
                        className="min-h-28 bg-muted/15 p-2"
                      />
                    );
                  }

                  return (
                    <div
                      key={cell.date}
                      className="flex min-h-28 flex-col gap-1.5 p-2"
                    >
                      <span className="text-[0.6875rem] font-semibold tabular-nums text-muted-foreground">
                        {cell.dayNumber}
                      </span>

                      {cell.games.map((game) => {
                        const isHome =
                          game.homeTeam.abbrev?.toUpperCase() === team.abbrev;
                        const opponent = isHome ? game.awayTeam : game.homeTeam;
                        const outcome = getOutcomeBadge(game, team.abbrev);
                        const live = isGameLive(game.gameState);

                        return (
                          <Link
                            key={game.id}
                            href={`/game/${game.id}`}
                            className={cn(
                              "group flex flex-1 flex-col justify-between gap-1.5 rounded-lg border p-2 text-xs transition-colors hover:border-primary/50",
                              isHome
                                ? "border-border bg-card hover:bg-accent/40"
                                : "border-border/70 bg-muted/25 hover:bg-accent/40"
                            )}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[0.625rem] font-bold uppercase text-muted-foreground">
                                {isHome ? "vs" : "@"}
                              </span>
                              <TeamLogoBadge
                                abbrev={opponent.abbrev}
                                size="xs"
                              />
                            </div>
                            <div className="truncate font-bold text-foreground group-hover:text-primary">
                              {opponent.abbrev}
                            </div>
                            <div>
                              {live ? (
                                <Badge
                                  variant="live-solid"
                                  className="px-1.5 py-0 text-[0.625rem]"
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
                                  className="px-1.5 py-0 text-[0.625rem] tabular-nums"
                                >
                                  {outcome.label}
                                </Badge>
                              ) : game.startTimeUTC ? (
                                <span className="text-[0.6875rem] font-medium tabular-nums text-muted-foreground">
                                  <LocalDateTime
                                    iso={game.startTimeUTC}
                                    options={GAME_TIME_OPTIONS}
                                  />
                                </span>
                              ) : null}
                            </div>
                          </Link>
                        );
                      })}
                    </div>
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

                  return (
                    <Link
                      key={game.id}
                      href={`/game/${game.id}`}
                      className="flex items-center justify-between gap-3 px-4 py-3 text-xs transition-colors hover:bg-muted/40"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-18 shrink-0 font-medium tabular-nums text-muted-foreground">
                          {game.gameDate.slice(0, 10)}
                        </span>
                        <span className="w-5 text-[0.6875rem] font-bold uppercase text-muted-foreground">
                          {isHome ? "vs" : "@"}
                        </span>
                        <TeamLogoBadge abbrev={opponent.abbrev} size="xs" />
                        <span className="font-bold text-foreground">
                          {opponent.abbrev}
                        </span>
                      </div>
                      <div>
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
                            className="text-[0.625rem] tabular-nums"
                          >
                            {outcome.label}
                          </Badge>
                        ) : game.startTimeUTC ? (
                          <span className="tabular-nums text-muted-foreground">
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
