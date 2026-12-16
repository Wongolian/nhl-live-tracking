"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  Loader2,
  Tv,
  X,
} from "lucide-react";
import useSWR from "swr";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TeamLogoBadge } from "@/components/ui/team-logo-badge";
import { gameDetailsKey, playByPlayKey } from "@/lib/cacheKeys";
import { jsonFetcher } from "@/lib/fetcher";
import { getBroadcastNetworks, getTeamSituationTag } from "@/lib/game-helpers";
import {
  formatPeriodLabel,
  getGameStatusLabel,
  isGameLive,
  isGameUpcoming,
} from "@/lib/gameStatus";
import type {
  NhlGameDetailsPayload,
  NhlLinescorePeriod,
  NhlPlayByPlayResponse,
  NhlScoreboardGame,
} from "@/lib/nhl";
import { getDistinctTeamBarColors } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";
import { BoxscoreSheet } from "./boxscore-sheet";
import { PeriodLinescoreCard } from "./game-extras";
import { GameStatsBarCard } from "./game-right-rail";
import { MatchupPreview } from "./matchup-preview";
import { PenaltiesSummary } from "./penalties-summary";
import { RinkShotMap } from "./rink-shot-map";
import { ScoringSummary } from "./scoring-summary";

type ModalTab = "summary" | "boxscore" | "shotmap";

const TIME_OPTIONS: Intl.DateTimeFormatOptions = {
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
};

const DATE_OPTIONS: Intl.DateTimeFormatOptions = {
  month: "short",
  day: "numeric",
  year: "numeric",
};

interface GameDetailDialogProps {
  gameId: number;
  game: NhlScoreboardGame;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function GameDetailDialog({
  gameId,
  game,
  open,
  onOpenChange,
}: GameDetailDialogProps) {
  const [activeTab, setActiveTab] = useState<ModalTab>("summary");
  const isDark = useIsDarkTheme();

  const { data, error, isLoading } = useSWR<NhlGameDetailsPayload>(
    open && gameId ? gameDetailsKey(gameId) : null,
    jsonFetcher,
    {
      revalidateOnFocus: false,
      dedupingInterval: 5000,
      refreshInterval: (latestData) => {
        const state =
          latestData?.boxscore?.gameState ??
          latestData?.landing?.gameState ??
          game.gameState;
        return isGameLive(state) ? 15000 : 0;
      },
    }
  );

  const boxscore = data?.boxscore ?? null;
  const landing = data?.landing ?? null;
  const rightRail = data?.rightRail ?? null;
  const source = boxscore ?? landing ?? game;

  const away = boxscore?.awayTeam ?? landing?.awayTeam ?? game.awayTeam;
  const home = boxscore?.homeTeam ?? landing?.homeTeam ?? game.homeTeam;

  const awayStats = boxscore?.playerByGameStats?.awayTeam;
  const homeStats = boxscore?.playerByGameStats?.homeTeam;
  const hasBoxscorePlayers = Boolean(
    awayStats?.forwards?.length ||
      awayStats?.defense?.length ||
      homeStats?.forwards?.length ||
      homeStats?.defense?.length
  );

  const isUpcoming =
    isGameUpcoming(game) || (!hasBoxscorePlayers && Boolean(landing?.matchup));

  // Lazy-fetch play-by-play only when the user opens the Shot Map tab inside Quick-View
  const { data: playByPlay, isLoading: pbpLoading } =
    useSWR<NhlPlayByPlayResponse>(
      open && !isUpcoming && activeTab === "shotmap"
        ? playByPlayKey(gameId)
        : null,
      jsonFetcher,
      {
        revalidateOnFocus: false,
        dedupingInterval: 10000,
      }
    );

  const [awayColor, homeColor] = getDistinctTeamBarColors(
    away?.abbrev,
    home?.abbrev,
    isDark
  );

  const isLive = isGameLive(source);
  const inIntermission = Boolean(source?.clock?.inIntermission);
  const timeRemaining = source?.clock?.timeRemaining ?? null;
  const periodNum =
    source?.period ?? source?.periodDescriptor?.number ?? undefined;
  const periodBadge =
    periodNum != null || source?.periodDescriptor?.periodType
      ? formatPeriodLabel(source?.periodDescriptor, periodNum, "short").toUpperCase()
      : "LIVE";

  const staticStatusLabel =
    getGameStatusLabel(source) ??
    (isUpcoming ? null : (source?.gameState ?? "FINAL"));

  const startTimeUTC = source?.startTimeUTC;
  const fallbackDate = source?.gameDate ?? "";
  const venueText =
    boxscore?.venue?.default ??
    landing?.venue?.default ??
    game.venue?.default ??
    "NHL Game Center";
  const networks = getBroadcastNetworks(source?.tvBroadcasts);

  const awayCity =
    away?.placeName?.default ?? away?.placeNameWithPreposition?.default ?? "";
  const awayName =
    away?.commonName?.default ??
    away?.name?.default ??
    away?.abbrev ??
    "Away";

  const homeCity =
    home?.placeName?.default ?? home?.placeNameWithPreposition?.default ?? "";
  const homeName =
    home?.commonName?.default ??
    home?.name?.default ??
    home?.abbrev ??
    "Home";

  const awayScore = away?.score ?? 0;
  const homeScore = home?.score ?? 0;
  const awayLeading = !isUpcoming && awayScore > homeScore;
  const homeLeading = !isUpcoming && homeScore > awayScore;
  const effectiveSituation =
    landing?.situation ?? boxscore?.situation ?? game.situation ?? null;
  const awayTag = isLive ? getTeamSituationTag(effectiveSituation, "away") : null;
  const homeTag = isLive ? getTeamSituationTag(effectiveSituation, "home") : null;

  const totalGoals =
    (landing?.summary?.scoring ?? []).reduce(
      (sum, p) => sum + (p.goals?.length ?? 0),
      0
    ) || (game.goals?.length ?? 0);

  const linescorePeriods: NhlLinescorePeriod[] =
    rightRail?.linescore?.byPeriod ??
    landing?.summary?.linescore?.byPeriod ??
    [];

  const centerStatusElement =
    isLive && timeRemaining ? (
      <div className="flex flex-col items-center justify-center text-center">
        <div className="flex items-center gap-1.5 text-xs font-bold tabular-nums text-foreground sm:text-sm">
          {!inIntermission && (
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full bg-success animate-pulse motion-reduce:animate-none"
            />
          )}
          <span>{timeRemaining}</span>
        </div>
        <Badge
          variant={inIntermission ? "secondary" : "success-solid"}
          className="mt-1 px-2.5 py-0.5 text-[0.6875rem] font-bold uppercase tracking-wide"
        >
          {inIntermission ? `${periodBadge} INT` : periodBadge}
        </Badge>
      </div>
    ) : (
      <div className="flex flex-col items-center justify-center text-center">
        <Badge
          variant={isLive ? "success-solid" : "secondary"}
          className="px-2.5 py-0.5 text-xs font-bold tabular-nums"
        >
          {staticStatusLabel ?? (
            <LocalDateTime
              iso={startTimeUTC}
              options={TIME_OPTIONS}
              fallback="Upcoming"
            />
          )}
        </Badge>
        {(startTimeUTC || fallbackDate) && (
          <span className="mt-1 text-[0.6875rem] font-medium tabular-nums text-muted-foreground">
            {startTimeUTC ? (
              <LocalDateTime
                iso={startTimeUTC}
                options={DATE_OPTIONS}
                fallback={fallbackDate}
              />
            ) : (
              fallbackDate
            )}
          </span>
        )}
      </div>
    );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setActiveTab("summary");
        onOpenChange(next);
      }}
    >
      <DialogContent
        showCloseButton={false}
        onClick={(e) => {
          const target = e.target as HTMLElement | null;
          const anchor = target?.closest("a[href]");
          if (anchor) {
            setActiveTab("summary");
            onOpenChange(false);
          }
        }}
        className="flex max-h-[92dvh] w-[calc(100vw-0.75rem)] max-w-340 flex-col gap-0 overflow-hidden p-0 sm:w-[calc(100vw-2rem)]"
      >
        {/* Broadcast Header */}
        <div className="shrink-0 border-b border-border bg-card">
          {/* Utility Bar */}
          <div className="flex items-center justify-between gap-3 border-b border-border/45 px-4 py-2.5 sm:px-6">
            <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground sm:text-sm">
              <DialogTitle className="truncate font-medium leading-none text-muted-foreground">
                {venueText}
              </DialogTitle>
              {networks.length > 0 && (
                <span className="hidden items-center gap-1.5 truncate text-xs leading-none text-muted-foreground sm:inline-flex">
                  <span aria-hidden="true">•</span>
                  <Tv className="size-3.5 shrink-0" />
                  <span className="truncate">{networks.join(", ")}</span>
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Button asChild size="sm">
                <Link
                  href={`/game/${gameId}`}
                  prefetch={true}
                  transitionTypes={["nav-forward"]}
                  onClick={() => {
                    setActiveTab("summary");
                    onOpenChange(false);
                  }}
                >
                  <span className="sm:hidden">Game Center</span>
                  <span className="hidden sm:inline">Open Game Center</span>
                  <ArrowUpRight className="size-3.5" />
                </Link>
              </Button>

              <DialogClose asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Close quick view"
                >
                  <X className="size-4" />
                </Button>
              </DialogClose>
            </div>
          </div>

          {/* Broadcast Arena Split Hero */}
          <div
            className={cn(
              "relative overflow-hidden px-4 py-4 sm:px-6 sm:py-5",
              !isDark && "bg-muted/30"
            )}
            style={
              isDark
                ? {
                    background: `linear-gradient(105deg, ${awayColor}2e 0%, ${awayColor}0e 42%, ${homeColor}0e 58%, ${homeColor}2e 100%)`,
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
            <div className="mx-auto grid max-w-4xl grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
              {/* Away Side */}
              <Link
                href={away?.abbrev ? `/teams/${away.abbrev}` : "/teams"}
                className="group flex min-w-0 items-center justify-end gap-3 text-right sm:gap-4"
              >
                <div className="min-w-0">
                  {awayCity && (
                    <div className="hidden truncate text-xs font-medium text-muted-foreground sm:block">
                      {awayCity}
                    </div>
                  )}
                  <div className="flex items-center justify-end gap-1.5">
                    {awayTag && (
                      <Badge
                        variant="warning"
                        className="px-1.5 py-0 text-[0.625rem] font-extrabold uppercase"
                      >
                        {awayTag}
                      </Badge>
                    )}
                    <span className="truncate text-sm font-extrabold tracking-tight text-foreground group-hover:text-primary sm:text-xl">
                      {awayName}
                    </span>
                  </div>
                  {isUpcoming
                    ? away?.record && (
                        <div className="mt-0.5 text-xs font-medium tabular-nums text-muted-foreground">
                          {away.record}
                        </div>
                      )
                    : away?.sog != null && (
                        <div className="mt-0.5 text-xs font-semibold tabular-nums text-muted-foreground">
                          SOG {away.sog}
                        </div>
                      )}
                </div>
                <TeamLogoBadge
                  abbrev={away?.abbrev}
                  logoUrl={away?.logo}
                  size="xl"
                  alt={away?.abbrev ?? "Away"}
                  className="group-hover:scale-105"
                />
              </Link>

              {/* Center Scoreboard Bug + Inline Period Linescore */}
              <div className="flex shrink-0 flex-col items-center justify-center gap-1.5 text-center">
                <div className="flex items-center gap-3 sm:gap-5">
                  {!isUpcoming && (
                    <span
                      className={cn(
                        "text-3xl font-black tabular-nums tracking-tight sm:text-5xl",
                        awayLeading
                          ? "text-foreground"
                          : isDark
                            ? "text-muted-foreground/75"
                            : "text-muted-foreground"
                      )}
                    >
                      {awayScore}
                    </span>
                  )}
                  {centerStatusElement}
                  {!isUpcoming && (
                    <span
                      className={cn(
                        "text-3xl font-black tabular-nums tracking-tight sm:text-5xl",
                        homeLeading
                          ? "text-foreground"
                          : isDark
                            ? "text-muted-foreground/75"
                            : "text-muted-foreground"
                      )}
                    >
                      {homeScore}
                    </span>
                  )}
                </div>

                {!isUpcoming && linescorePeriods.length > 0 && (
                  <div className="hidden flex-wrap items-center justify-center gap-1 rounded-full border border-border/60 bg-card/80 px-2.5 py-0.5 text-[0.625rem] font-medium tabular-nums text-muted-foreground sm:inline-flex">
                    {linescorePeriods.map((p, idx) => (
                      <span key={idx} className="inline-flex items-center gap-1">
                        {idx > 0 && (
                          <span aria-hidden="true" className="text-border">
                            ·
                          </span>
                        )}
                        <span className="font-semibold text-foreground/80">
                          {formatPeriodLabel(
                            p.periodDescriptor,
                            idx + 1,
                            "short"
                          )}
                        </span>
                        <span>
                          {p.away ?? 0}–{p.home ?? 0}
                        </span>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Home Side */}
              <Link
                href={home?.abbrev ? `/teams/${home.abbrev}` : "/teams"}
                className="group flex min-w-0 items-center justify-start gap-3 text-left sm:gap-4"
              >
                <TeamLogoBadge
                  abbrev={home?.abbrev}
                  logoUrl={home?.logo}
                  size="xl"
                  alt={home?.abbrev ?? "Home"}
                  className="group-hover:scale-105"
                />
                <div className="min-w-0">
                  {homeCity && (
                    <div className="hidden truncate text-xs font-medium text-muted-foreground sm:block">
                      {homeCity}
                    </div>
                  )}
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-extrabold tracking-tight text-foreground group-hover:text-primary sm:text-xl">
                      {homeName}
                    </span>
                    {homeTag && (
                      <Badge
                        variant="warning"
                        className="px-1.5 py-0 text-[0.625rem] font-extrabold uppercase"
                      >
                        {homeTag}
                      </Badge>
                    )}
                  </div>
                  {isUpcoming
                    ? home?.record && (
                        <div className="mt-0.5 text-xs font-medium tabular-nums text-muted-foreground">
                          {home.record}
                        </div>
                      )
                    : home?.sog != null && (
                        <div className="mt-0.5 text-xs font-semibold tabular-nums text-muted-foreground">
                          SOG {home.sog}
                        </div>
                      )}
                </div>
              </Link>
            </div>
          </div>

          {/* Centered Tab Strip */}
          {!isUpcoming && (
            <div className="relative flex items-center justify-center border-t border-border/60 bg-muted/25 px-4 py-2 sm:px-6">
              <Tabs
                value={activeTab}
                onValueChange={(v) => setActiveTab(v as ModalTab)}
              >
                <TabsList>
                  <TabsTrigger value="summary" className="gap-1.5">
                    <span>Summary</span>
                    {totalGoals > 0 && (
                      <Badge
                        variant="secondary"
                        className="h-4 px-1.5 text-[0.625rem] tabular-nums"
                      >
                        {totalGoals}
                      </Badge>
                    )}
                  </TabsTrigger>
                  <TabsTrigger
                    value="boxscore"
                    disabled={!hasBoxscorePlayers}
                  >
                    Box Score
                  </TabsTrigger>
                  <TabsTrigger value="shotmap">Shot Map</TabsTrigger>
                </TabsList>
              </Tabs>

              <div className="pointer-events-none absolute right-6 hidden items-center gap-2 text-xs text-muted-foreground md:flex">
                {isLive ? (
                  <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                    <span
                      aria-hidden="true"
                      className="size-1.5 rounded-full bg-success animate-pulse motion-reduce:animate-none"
                    />
                    Live • 15s
                  </span>
                ) : (
                  <span className="tabular-nums">
                    {staticStatusLabel}
                    {fallbackDate ? ` • ${fallbackDate}` : ""}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 overflow-y-auto bg-background/50 p-4 sm:p-6">
          {isLoading && (
            <div className="flex flex-col gap-4 py-2">
              <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin" />
                <span>Loading game details…</span>
              </div>
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
                <Skeleton className="h-72 rounded-xl" />
                <Skeleton className="h-72 rounded-xl" />
              </div>
            </div>
          )}

          {error && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Unable to load game details</AlertTitle>
              <AlertDescription>
                Could not load game details for this matchup.
              </AlertDescription>
            </Alert>
          )}

          {!isLoading && !error && isUpcoming && landing?.matchup && (
            <MatchupPreview
              landing={landing}
              awayTeam={away}
              homeTeam={home}
              compactRoster
            />
          )}

          {!isLoading && !error && !isUpcoming && (boxscore || landing) && (
            <>
              {activeTab === "summary" && (
                <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
                  <ScoringSummary
                    landing={landing}
                    fallbackGoals={game.goals ?? []}
                    awayTeam={away}
                    homeTeam={home}
                  />

                  <div className="flex min-w-0 flex-col gap-4">
                    <PeriodLinescoreCard
                      landing={
                        rightRail?.linescore
                          ? {
                              ...(landing ?? { id: gameId }),
                              summary: {
                                ...landing?.summary,
                                linescore: rightRail.linescore,
                              },
                            }
                          : landing
                      }
                      awayTeam={away}
                      homeTeam={home}
                    />
                    <GameStatsBarCard
                      teamGameStats={rightRail?.teamGameStats}
                      awayTeam={away}
                      homeTeam={home}
                      awayStats={awayStats}
                      homeStats={homeStats}
                    />
                    <PenaltiesSummary
                      penalties={landing?.summary?.penalties}
                    />
                  </div>
                </div>
              )}

              {activeTab === "boxscore" && hasBoxscorePlayers && (
                <BoxscoreSheet
                  awayTeam={away}
                  homeTeam={home}
                  awayStats={awayStats}
                  homeStats={homeStats}
                  awayScratches={rightRail?.gameInfo?.awayTeam?.scratches}
                  homeScratches={rightRail?.gameInfo?.homeTeam?.scratches}
                />
              )}

              {activeTab === "shotmap" &&
                (pbpLoading && !playByPlay ? (
                  <Skeleton className="h-80 w-full rounded-2xl" />
                ) : playByPlay ? (
                  <RinkShotMap playByPlay={playByPlay} />
                ) : (
                  <Empty className="py-12">
                    <EmptyHeader>
                      <EmptyTitle>Shot map unavailable</EmptyTitle>
                      <EmptyDescription>
                        Shot map data isn&apos;t available for this game yet.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                ))}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
