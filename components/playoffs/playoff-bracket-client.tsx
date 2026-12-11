"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import useSWR from "swr";
import {
  Calendar,
  ChevronRight,
  ExternalLink,
  MapPin,
  Trophy,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { jsonFetcher } from "@/lib/fetcher";
import type {
  NhlPlayoffBracketResponse,
  NhlPlayoffSeries,
  NhlPlayoffSeriesGame,
  NhlPlayoffSeriesScheduleResponse,
  NhlPlayoffTeam,
} from "@/lib/nhl";
import { getTeamLogoUrl, getTeamPrimaryColor } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";

const PLAYOFF_YEARS = [2026, 2025, 2024, 2023, 2022] as const;

function getTeamLogo(team: NhlPlayoffTeam | undefined, isDark: boolean): string | null {
  if (!team) return null;
  if (isDark && team.darkLogo) return team.darkLogo;
  if (!isDark && team.logo) return team.logo;
  if (team.abbrev) return getTeamLogoUrl(team.abbrev, isDark ? "dark" : "light");
  return team.logo ?? team.darkLogo ?? null;
}

function getSeriesStatusText(series: NhlPlayoffSeries): string {
  const topW = series.topSeedWins ?? 0;
  const botW = series.bottomSeedWins ?? 0;
  const topAbbr = series.topSeedTeam?.abbrev ?? "TBD";
  const botAbbr = series.bottomSeedTeam?.abbrev ?? "TBD";

  if (!series.topSeedTeam && !series.bottomSeedTeam) return "Matchup TBD";
  if (series.winningTeamId) {
    const winner =
      series.winningTeamId === series.topSeedTeam?.id
        ? topAbbr
        : series.winningTeamId === series.bottomSeedTeam?.id
          ? botAbbr
          : null;
    if (winner) {
      return `${winner} wins ${Math.max(topW, botW)}–${Math.min(topW, botW)}`;
    }
  }
  if (topW === 0 && botW === 0) return "Best-of-7";
  if (topW === botW) return `Tied ${topW}–${botW}`;
  return topW > botW
    ? `${topAbbr} leads ${topW}–${botW}`
    : `${botAbbr} leads ${botW}–${topW}`;
}

function formatGameDateTime(iso?: string): string {
  if (!iso) return "TBD";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "TBD";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function formatGameTime(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatGameStatusBadge(game: NhlPlayoffSeriesGame): {
  label: string;
  isLive: boolean;
  isFinal: boolean;
} {
  const state = game.gameState ?? "";
  if (state === "LIVE" || state === "CRIT") {
    return { label: "LIVE", isLive: true, isFinal: false };
  }
  if (state === "FINAL" || state === "OFF") {
    const lastType = game.gameOutcome?.lastPeriodType;
    const pNum = game.periodDescriptor?.number ?? 3;
    if (lastType === "OT") {
      const otCount = Math.max(1, pNum - 3);
      return {
        label: otCount > 1 ? `FINAL / ${otCount}OT` : "FINAL / OT",
        isLive: false,
        isFinal: true,
      };
    }
    return { label: "FINAL", isLive: false, isFinal: true };
  }
  if (game.ifNecessary) {
    return { label: "IF NECESSARY", isLive: false, isFinal: false };
  }
  return {
    label: formatGameTime(game.startTimeUTC) || "SCHEDULED",
    isLive: false,
    isFinal: false,
  };
}

function SeriesTeamRow({
  team,
  rankAbbrev,
  wins,
  isWinner,
  isLoser,
  isDark,
  compact,
}: {
  team?: NhlPlayoffTeam;
  rankAbbrev?: string;
  wins?: number;
  isWinner: boolean;
  isLoser: boolean;
  isDark: boolean;
  compact?: boolean;
}) {
  const logo = getTeamLogo(team, isDark);

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-2 px-2.5",
        compact ? "py-1.5" : "py-2",
        isLoser && "opacity-50"
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
        {logo ? (
          <Image
            src={logo}
            alt=""
            width={compact ? 18 : 22}
            height={compact ? 18 : 22}
            unoptimized
            className={cn("shrink-0 object-contain", compact ? "size-[18px]" : "size-[22px]")}
          />
        ) : (
          <div
            className={cn(
              "shrink-0 rounded-full bg-muted",
              compact ? "size-[18px]" : "size-[22px]"
            )}
          />
        )}

        <div className="flex min-w-0 items-baseline gap-1.5">
          {rankAbbrev && (
            <span className="shrink-0 text-[10px] font-semibold text-muted-foreground tabular-nums">
              {rankAbbrev}
            </span>
          )}
          <span
            className={cn(
              "truncate text-xs",
              isWinner
                ? "font-bold text-foreground"
                : team
                  ? "font-medium text-foreground"
                  : "italic text-muted-foreground"
            )}
          >
            {compact
              ? (team?.abbrev ?? "TBD")
              : (team?.commonName?.default ?? team?.abbrev ?? "TBD")}
          </span>
        </div>
      </div>

      <span
        className={cn(
          "shrink-0 text-sm tabular-nums",
          isWinner
            ? "font-bold text-foreground"
            : "font-semibold text-muted-foreground"
        )}
      >
        {team ? (wins ?? 0) : "–"}
      </span>
    </div>
  );
}

function SeriesCard({
  series,
  isDark,
  onSelect,
  compact = false,
  highlightFinal = false,
}: {
  series?: NhlPlayoffSeries;
  isDark: boolean;
  onSelect: (series: NhlPlayoffSeries) => void;
  compact?: boolean;
  highlightFinal?: boolean;
}) {
  if (!series) {
    return (
      <div className="rounded-lg border border-dashed border-border/60 bg-muted/20 p-3 text-center text-xs text-muted-foreground">
        TBD
      </div>
    );
  }

  const hasTeams = Boolean(series.topSeedTeam || series.bottomSeedTeam);
  const topWon =
    series.winningTeamId != null &&
    series.winningTeamId === series.topSeedTeam?.id;
  const botWon =
    series.winningTeamId != null &&
    series.winningTeamId === series.bottomSeedTeam?.id;

  const winnerColor = topWon
    ? getTeamPrimaryColor(series.topSeedTeam?.abbrev, "#334155")
    : botWon
      ? getTeamPrimaryColor(series.bottomSeedTeam?.abbrev, "#334155")
      : undefined;

  return (
    <button
      type="button"
      disabled={!hasTeams}
      onClick={() => hasTeams && onSelect(series)}
      className={cn(
        "group w-full overflow-hidden rounded-xl border bg-card text-left transition-all",
        hasTeams
          ? "cursor-pointer hover:border-primary/50 hover:shadow-sm"
          : "cursor-default opacity-75",
        highlightFinal
          ? "border-amber-500/40 ring-1 ring-amber-500/20"
          : "border-border"
      )}
      style={
        highlightFinal && winnerColor
          ? {
              backgroundImage: `linear-gradient(135deg, ${winnerColor}1f 0%, transparent 65%)`,
            }
          : undefined
      }
    >
      <div
        className={cn(
          "flex items-center justify-between border-b border-border/60 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide",
          highlightFinal
            ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
            : "bg-muted/40 text-muted-foreground"
        )}
      >
        <span className="flex items-center gap-1 truncate">
          {highlightFinal && <Trophy className="size-3 shrink-0" />}
          {highlightFinal
            ? "Stanley Cup Final"
            : `Series ${series.seriesLetter}`}
        </span>
        {hasTeams && (
          <ChevronRight className="size-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
        )}
      </div>

      <div className="divide-y divide-border/50">
        <SeriesTeamRow
          team={series.topSeedTeam}
          rankAbbrev={series.topSeedRankAbbrev}
          wins={series.topSeedWins}
          isWinner={topWon}
          isLoser={botWon}
          isDark={isDark}
          compact={compact}
        />
        <SeriesTeamRow
          team={series.bottomSeedTeam}
          rankAbbrev={series.bottomSeedRankAbbrev}
          wins={series.bottomSeedWins}
          isWinner={botWon}
          isLoser={topWon}
          isDark={isDark}
          compact={compact}
        />
      </div>

      <div className="border-t border-border/50 bg-muted/20 px-2.5 py-1 text-[10px] font-medium text-muted-foreground">
        {getSeriesStatusText(series)}
      </div>
    </button>
  );
}

function SeriesDetailDialog({
  year,
  series,
  open,
  onOpenChange,
  isDark,
}: {
  year: number;
  series: NhlPlayoffSeries | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isDark: boolean;
}) {
  const letter = series?.seriesLetter?.toLowerCase();
  const { data, isLoading, error } = useSWR<NhlPlayoffSeriesScheduleResponse>(
    open && letter
      ? `/api/playoffs/series?year=${year}&letter=${letter}`
      : null,
    jsonFetcher,
    { revalidateOnFocus: false }
  );

  const topTeam = series?.topSeedTeam;
  const botTeam = series?.bottomSeedTeam;
  const topLogo = getTeamLogo(topTeam, isDark);
  const botLogo = getTeamLogo(botTeam, isDark);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        {series && (
          <>
            <DialogHeader className="space-y-2">
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="text-[11px]">
                  {year} Playoffs • {series.seriesTitle ?? `Round ${series.playoffRound}`}
                </Badge>
                <Badge variant="outline" className="text-[11px]">
                  Series {series.seriesLetter}
                </Badge>
              </div>
              <DialogTitle className="text-lg sm:text-xl">
                {topTeam?.name?.default ?? topTeam?.abbrev ?? "TBD"} vs.{" "}
                {botTeam?.name?.default ?? botTeam?.abbrev ?? "TBD"}
              </DialogTitle>
              <DialogDescription>
                {getSeriesStatusText(series)} • Click any game to open full Game
                Center
              </DialogDescription>
            </DialogHeader>

            {/* Series Tally Header */}
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-xl border border-border bg-muted/30 p-3.5">
              <div className="flex items-center gap-2.5">
                {topLogo && (
                  <Image
                    src={topLogo}
                    alt=""
                    width={36}
                    height={36}
                    unoptimized
                    className="size-9 shrink-0 object-contain"
                  />
                )}
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-foreground">
                    {topTeam?.commonName?.default ?? topTeam?.abbrev ?? "TBD"}
                  </div>
                  {series.topSeedRankAbbrev && (
                    <div className="text-[11px] text-muted-foreground">
                      Seed {series.topSeedRankAbbrev}
                    </div>
                  )}
                </div>
              </div>

              <div className="text-center text-2xl font-extrabold tracking-tight text-foreground tabular-nums">
                {series.topSeedWins ?? 0} – {series.bottomSeedWins ?? 0}
              </div>

              <div className="flex items-center justify-end gap-2.5 text-right">
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-foreground">
                    {botTeam?.commonName?.default ?? botTeam?.abbrev ?? "TBD"}
                  </div>
                  {series.bottomSeedRankAbbrev && (
                    <div className="text-[11px] text-muted-foreground">
                      Seed {series.bottomSeedRankAbbrev}
                    </div>
                  )}
                </div>
                {botLogo && (
                  <Image
                    src={botLogo}
                    alt=""
                    width={36}
                    height={36}
                    unoptimized
                    className="size-9 shrink-0 object-contain"
                  />
                )}
              </div>
            </div>

            {/* Game-by-Game Schedule */}
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Series Schedule &amp; Results
              </div>

              {isLoading && (
                <div className="space-y-2">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-16 w-full rounded-lg" />
                  ))}
                </div>
              )}

              {error && (
                <p className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
                  Could not load game-by-game schedule for this series.
                </p>
              )}

              {!isLoading && !error && data?.games && data.games.length > 0 && (
                <div className="space-y-2">
                  {data.games.map((game) => {
                    const status = formatGameStatusBadge(game);
                    const awayLogo = getTeamLogoUrl(
                      game.awayTeam.abbrev,
                      isDark ? "dark" : "light"
                    );
                    const homeLogo = getTeamLogoUrl(
                      game.homeTeam.abbrev,
                      isDark ? "dark" : "light"
                    );
                    const awayScore = game.awayTeam.score;
                    const homeScore = game.homeTeam.score;
                    const awayWon =
                      status.isFinal &&
                      awayScore != null &&
                      homeScore != null &&
                      awayScore > homeScore;
                    const homeWon =
                      status.isFinal &&
                      awayScore != null &&
                      homeScore != null &&
                      homeScore > awayScore;

                    return (
                      <Link
                        key={game.id}
                        href={`/game/${game.id}`}
                        className="group flex flex-col gap-2 rounded-lg border border-border bg-card p-3 transition-colors hover:border-primary/50 hover:bg-muted/30 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-16 shrink-0">
                            <div className="text-xs font-bold text-foreground">
                              Game {game.gameNumber}
                            </div>
                            <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                              <Calendar className="size-3" />
                              {formatGameDateTime(game.startTimeUTC)}
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <div
                              className={cn(
                                "flex items-center gap-1.5",
                                homeWon && "opacity-60"
                              )}
                            >
                              <Image
                                src={awayLogo}
                                alt=""
                                width={20}
                                height={20}
                                unoptimized
                                className="size-5 object-contain"
                              />
                              <span
                                className={cn(
                                  "text-sm",
                                  awayWon ? "font-bold" : "font-medium"
                                )}
                              >
                                {game.awayTeam.abbrev}
                              </span>
                              {awayScore != null && (
                                <span
                                  className={cn(
                                    "ml-0.5 text-base tabular-nums",
                                    awayWon ? "font-bold" : "font-semibold"
                                  )}
                                >
                                  {awayScore}
                                </span>
                              )}
                            </div>

                            <span className="text-xs text-muted-foreground">
                              @
                            </span>

                            <div
                              className={cn(
                                "flex items-center gap-1.5",
                                awayWon && "opacity-60"
                              )}
                            >
                              <Image
                                src={homeLogo}
                                alt=""
                                width={20}
                                height={20}
                                unoptimized
                                className="size-5 object-contain"
                              />
                              <span
                                className={cn(
                                  "text-sm",
                                  homeWon ? "font-bold" : "font-medium"
                                )}
                              >
                                {game.homeTeam.abbrev}
                              </span>
                              {homeScore != null && (
                                <span
                                  className={cn(
                                    "ml-0.5 text-base tabular-nums",
                                    homeWon ? "font-bold" : "font-semibold"
                                  )}
                                >
                                  {homeScore}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 sm:justify-end">
                          {game.venue?.default && (
                            <span className="hidden items-center gap-1 text-[11px] text-muted-foreground md:inline-flex">
                              <MapPin className="size-3" />
                              {game.venue.default}
                            </span>
                          )}
                          <Badge
                            variant={
                              status.isLive
                                ? "destructive"
                                : status.isFinal
                                  ? "secondary"
                                  : "outline"
                            }
                            className="text-[10px] tabular-nums"
                          >
                            {status.label}
                          </Badge>
                          <ExternalLink className="size-3.5 text-muted-foreground opacity-60 transition-opacity group-hover:opacity-100" />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function PlayoffBracketClient({
  initialYear,
  initialData,
}: {
  initialYear: number;
  initialData: NhlPlayoffBracketResponse | null;
}) {
  const isDark = useIsDarkTheme();
  const [year, setYear] = useState<number>(initialYear);
  const [selectedSeries, setSelectedSeries] = useState<NhlPlayoffSeries | null>(
    null
  );

  const { data, isLoading, error } = useSWR<NhlPlayoffBracketResponse>(
    `/api/playoffs/bracket?year=${year}`,
    jsonFetcher,
    {
      fallbackData: year === initialYear && initialData ? initialData : undefined,
      revalidateOnFocus: false,
    }
  );

  const byLetter = useMemo(() => {
    const map = new Map<string, NhlPlayoffSeries>();
    for (const s of data?.series ?? []) {
      map.set(s.seriesLetter.toUpperCase(), s);
    }
    return map;
  }, [data]);

  const eastR1 = ["A", "B", "C", "D"].map((l) => byLetter.get(l));
  const westR1 = ["E", "F", "G", "H"].map((l) => byLetter.get(l));
  const eastR2 = ["I", "J"].map((l) => byLetter.get(l));
  const westR2 = ["K", "L"].map((l) => byLetter.get(l));
  const eastCF = byLetter.get("M");
  const westCF = byLetter.get("N");
  const cupFinal = byLetter.get("O");

  const champion = useMemo(() => {
    if (!cupFinal?.winningTeamId) return null;
    if (cupFinal.winningTeamId === cupFinal.topSeedTeam?.id) {
      return cupFinal.topSeedTeam;
    }
    if (cupFinal.winningTeamId === cupFinal.bottomSeedTeam?.id) {
      return cupFinal.bottomSeedTeam;
    }
    return null;
  }, [cupFinal]);

  const champColor = champion
    ? getTeamPrimaryColor(champion.abbrev, "#b45309")
    : undefined;
  const champLogo = getTeamLogo(champion ?? undefined, isDark);

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-6 px-3 sm:px-5 lg:px-6">
      {/* Header & Season Picker */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Trophy className="size-5 text-amber-500" />
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Stanley Cup Playoffs
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Interactive 16-team bracket. Select any series to view its
            game-by-game results and jump straight into Game Center.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {PLAYOFF_YEARS.map((y) => (
            <Button
              key={y}
              size="sm"
              variant={year === y ? "default" : "outline"}
              className="h-8 px-3 text-xs tabular-nums"
              onClick={() => {
                setYear(y);
                setSelectedSeries(null);
              }}
            >
              {y}
            </Button>
          ))}
        </div>
      </div>

      {/* Champion Banner (when Cup Final is complete) */}
      {champion && cupFinal && (
        <Card
          className="overflow-hidden border-amber-500/35"
          style={{
            backgroundImage: `linear-gradient(105deg, ${champColor}26 0%, transparent 65%)`,
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 sm:px-6">
            <div className="flex items-center gap-3.5">
              {champLogo && (
                <Image
                  src={champLogo}
                  alt=""
                  width={44}
                  height={44}
                  unoptimized
                  className="size-11 shrink-0 object-contain"
                />
              )}
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  <Trophy className="size-3.5" />
                  {year} Stanley Cup Champions
                </div>
                <div className="text-lg font-bold text-foreground sm:text-xl">
                  {champion.name?.default ?? champion.abbrev}
                </div>
              </div>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedSeries(cupFinal)}
            >
              View Cup Final Series ({getSeriesStatusText(cupFinal)})
            </Button>
          </div>
        </Card>
      )}

      {/* Loading & Error */}
      {isLoading && !data && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full rounded-xl" />
          ))}
        </div>
      )}

      {error && (
        <Card className="p-6 text-center text-sm text-destructive">
          Unable to load the {year} Stanley Cup Playoff bracket right now.
        </Card>
      )}

      {data && data.series.length > 0 && (
        <>
          {/* Desktop Full 7-Column Symmetric Bracket (xl+) */}
          <div className="hidden xl:block">
            <div className="mb-3 grid grid-cols-7 gap-3 text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <div>East 1st Round</div>
              <div>East 2nd Round</div>
              <div>East Final</div>
              <div className="text-amber-600 dark:text-amber-400">
                Cup Final
              </div>
              <div>West Final</div>
              <div>West 2nd Round</div>
              <div>West 1st Round</div>
            </div>

            <div className="grid grid-cols-7 items-stretch gap-3">
              {/* Col 1: East R1 (A, B, C, D) */}
              <div className="flex flex-col justify-between gap-4">
                {eastR1.map((s, idx) => (
                  <SeriesCard
                    key={s?.seriesLetter ?? `er1-${idx}`}
                    series={s}
                    isDark={isDark}
                    onSelect={setSelectedSeries}
                    compact
                  />
                ))}
              </div>

              {/* Col 2: East R2 (I, J) */}
              <div className="flex flex-col justify-around gap-6 py-10">
                {eastR2.map((s, idx) => (
                  <SeriesCard
                    key={s?.seriesLetter ?? `er2-${idx}`}
                    series={s}
                    isDark={isDark}
                    onSelect={setSelectedSeries}
                    compact
                  />
                ))}
              </div>

              {/* Col 3: East Final (M) */}
              <div className="flex flex-col justify-center">
                <SeriesCard
                  series={eastCF}
                  isDark={isDark}
                  onSelect={setSelectedSeries}
                  compact
                />
              </div>

              {/* Col 4: Stanley Cup Final (O) */}
              <div className="flex flex-col justify-center">
                <SeriesCard
                  series={cupFinal}
                  isDark={isDark}
                  onSelect={setSelectedSeries}
                  highlightFinal
                />
              </div>

              {/* Col 5: West Final (N) */}
              <div className="flex flex-col justify-center">
                <SeriesCard
                  series={westCF}
                  isDark={isDark}
                  onSelect={setSelectedSeries}
                  compact
                />
              </div>

              {/* Col 6: West R2 (K, L) */}
              <div className="flex flex-col justify-around gap-6 py-10">
                {westR2.map((s, idx) => (
                  <SeriesCard
                    key={s?.seriesLetter ?? `wr2-${idx}`}
                    series={s}
                    isDark={isDark}
                    onSelect={setSelectedSeries}
                    compact
                  />
                ))}
              </div>

              {/* Col 7: West R1 (E, F, G, H) */}
              <div className="flex flex-col justify-between gap-4">
                {westR1.map((s, idx) => (
                  <SeriesCard
                    key={s?.seriesLetter ?? `wr1-${idx}`}
                    series={s}
                    isDark={isDark}
                    onSelect={setSelectedSeries}
                    compact
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Responsive Round-by-Round Tabs (< xl) */}
          <div className="xl:hidden">
            <Tabs defaultValue="r1" className="space-y-4">
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="r1" className="text-xs">
                  1st Rd
                </TabsTrigger>
                <TabsTrigger value="r2" className="text-xs">
                  2nd Rd
                </TabsTrigger>
                <TabsTrigger value="r3" className="text-xs">
                  Conf. Finals
                </TabsTrigger>
                <TabsTrigger value="r4" className="text-xs">
                  Cup Final
                </TabsTrigger>
              </TabsList>

              <TabsContent value="r1" className="space-y-5">
                <div className="space-y-2.5">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Eastern Conference — 1st Round
                  </h2>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {eastR1.map((s, i) => (
                      <SeriesCard
                        key={s?.seriesLetter ?? `m-er1-${i}`}
                        series={s}
                        isDark={isDark}
                        onSelect={setSelectedSeries}
                      />
                    ))}
                  </div>
                </div>
                <div className="space-y-2.5">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Western Conference — 1st Round
                  </h2>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {westR1.map((s, i) => (
                      <SeriesCard
                        key={s?.seriesLetter ?? `m-wr1-${i}`}
                        series={s}
                        isDark={isDark}
                        onSelect={setSelectedSeries}
                      />
                    ))}
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="r2" className="space-y-5">
                <div className="space-y-2.5">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Eastern Conference — 2nd Round
                  </h2>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {eastR2.map((s, i) => (
                      <SeriesCard
                        key={s?.seriesLetter ?? `m-er2-${i}`}
                        series={s}
                        isDark={isDark}
                        onSelect={setSelectedSeries}
                      />
                    ))}
                  </div>
                </div>
                <div className="space-y-2.5">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Western Conference — 2nd Round
                  </h2>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {westR2.map((s, i) => (
                      <SeriesCard
                        key={s?.seriesLetter ?? `m-wr2-${i}`}
                        series={s}
                        isDark={isDark}
                        onSelect={setSelectedSeries}
                      />
                    ))}
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="r3" className="space-y-3">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Eastern Conference Final
                    </h2>
                    <SeriesCard
                      series={eastCF}
                      isDark={isDark}
                      onSelect={setSelectedSeries}
                    />
                  </div>
                  <div className="space-y-2">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Western Conference Final
                    </h2>
                    <SeriesCard
                      series={westCF}
                      isDark={isDark}
                      onSelect={setSelectedSeries}
                    />
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="r4">
                <div className="mx-auto max-w-md">
                  <SeriesCard
                    series={cupFinal}
                    isDark={isDark}
                    onSelect={setSelectedSeries}
                    highlightFinal
                  />
                </div>
              </TabsContent>
            </Tabs>
          </div>
        </>
      )}

      {/* Series Schedule Modal */}
      <SeriesDetailDialog
        year={year}
        series={selectedSeries}
        open={Boolean(selectedSeries)}
        onOpenChange={(open) => {
          if (!open) setSelectedSeries(null);
        }}
        isDark={isDark}
      />
    </div>
  );
}
