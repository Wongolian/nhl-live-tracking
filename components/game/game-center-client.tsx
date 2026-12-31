"use client";

import { startTransition, useEffect, useRef, ViewTransition } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  Crosshair,
  Film,
  LayoutDashboard,
  ListVideo,
  MapPin,
  TableProperties,
  Tv,
} from "lucide-react";
import useSWR from "swr";
import { CLOSE_QUICK_VIEW_EVENT } from "@/components/layout/score-ticker-bar";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  ListSkeleton,
  MatchSkeleton,
  MetricsSkeleton,
  RinkSkeleton,
  TableSkeleton,
} from "@/components/ui/loading-skeletons";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { gameDetailsKey, playByPlayKey, shiftsKey } from "@/lib/cacheKeys";
import { jsonFetcher } from "@/lib/fetcher";
import { getBroadcastNetworks } from "@/lib/game-helpers";
import { isGameFinished, isGameLive, isGameUpcoming } from "@/lib/gameStatus";
import type {
  NhlGameDetailsPayload,
  NhlPlayByPlayResponse,
  NhlShiftChartsResponse,
} from "@/lib/nhl";
import { cn } from "@/lib/utils";
import { ThreeStarsCard } from "./game-extras";
import { GameArenaHero } from "./game-arena-hero";
import { GameRightRail } from "./game-right-rail";
import { PenaltiesSummary } from "./penalties-summary";
import { ScoringSummary } from "./scoring-summary";

const RinkShotMap = dynamic(
  () => import("./rink-shot-map").then((m) => m.RinkShotMap),
  {
    ssr: false,
    loading: () => <RinkSkeleton />,
  }
);

const MomentumChart = dynamic(
  () => import("./momentum-chart").then((m) => m.MomentumChart),
  {
    ssr: false,
    loading: () => <MetricsSkeleton count={3} label="Loading momentum" />,
  }
);

const BoxscoreSheet = dynamic(
  () => import("./boxscore-sheet").then((m) => m.BoxscoreSheet),
  {
    ssr: false,
    loading: () => <TableSkeleton label="Loading box score" />,
  }
);

const GameStoryRecap = dynamic(
  () => import("./game-story-recap").then((m) => m.GameStoryRecap),
  {
    ssr: false,
    loading: () => <ListSkeleton label="Loading game story" />,
  }
);

const MatchupPreview = dynamic(
  () => import("./matchup-preview").then((m) => m.MatchupPreview),
  {
    ssr: false,
    loading: () => <MetricsSkeleton count={4} label="Loading matchup preview" />,
  }
);

const PlayByPlayFeed = dynamic(
  () => import("./play-by-play-feed").then((m) => m.PlayByPlayFeed),
  {
    ssr: false,
    loading: () => <ListSkeleton label="Loading play-by-play" rows={7} />,
  }
);

const ShiftChart = dynamic(
  () => import("./shift-chart").then((m) => m.ShiftChart),
  {
    ssr: false,
    loading: () => <TableSkeleton label="Loading shift chart" rows={9} />,
  }
);

type GameCenterTab =
  | "summary"
  | "ice"
  | "story"
  | "boxscore"
  | "pbp"
  | "shifts";

export function GameCenterClient({ gameId }: { gameId: string }) {
  const params = useSearchParams();
  const requested = params.get("section");

  function setActiveTab(id: GameCenterTab) {
    startTransition(() => {
      const query = new URLSearchParams(params.toString());
      if (id === "summary") query.delete("section");
      else query.set("section", id);
      const q = query.toString();
      window.history.replaceState(
        null,
        "",
        window.location.pathname + (q ? `?${q}` : "")
      );
    });
  }

  const { data, error, isLoading, mutate } = useSWR<NhlGameDetailsPayload>(
    gameId ? gameDetailsKey(gameId) : null,
    jsonFetcher,
    {
      revalidateOnFocus: true,
      revalidateIfStale: false,
      dedupingInterval: 5000,
      refreshInterval: (latestData) => {
        const state =
          latestData?.boxscore?.gameState ?? latestData?.landing?.gameState;
        return isGameLive(state) ? 15000 : isGameUpcoming(state) ? 60000 : 0;
      },
    }
  );

  const landing = data?.landing ?? null;
  const boxscore = data?.boxscore ?? null;
  const rightRail = data?.rightRail ?? null;
  const source = boxscore ?? landing;
  const isUpcoming = isGameUpcoming(source);

  const awayTeam = boxscore?.awayTeam ?? landing?.awayTeam;
  const homeTeam = boxscore?.homeTeam ?? landing?.homeTeam;

  const awayStats =
    boxscore?.playerByGameStats?.awayTeam ??
    landing?.playerByGameStats?.awayTeam;
  const homeStats =
    boxscore?.playerByGameStats?.homeTeam ??
    landing?.playerByGameStats?.homeTeam;
  const hasBoxscorePlayers = Boolean(
    awayStats?.forwards?.length ||
      awayStats?.defense?.length ||
      homeStats?.forwards?.length ||
      homeStats?.defense?.length
  );

  const activeTab: GameCenterTab =
    requested === "ice" ||
    requested === "story" ||
    requested === "pbp" ||
    requested === "shifts" ||
    (requested === "boxscore" && hasBoxscorePlayers)
      ? requested
      : "summary";

  const {
    data: playByPlay,
    isLoading: pbpLoading,
    error: playError,
    mutate: retryPlays,
  } = useSWR<NhlPlayByPlayResponse>(
    source &&
      !isUpcoming &&
      ["summary", "ice", "pbp", "shifts"].includes(activeTab)
      ? playByPlayKey(gameId)
      : null,
    jsonFetcher,
    {
      revalidateOnFocus: true,
      revalidateIfStale: false,
      dedupingInterval: 5000,
      refreshInterval: (latestData) =>
        isGameLive(latestData?.gameState ?? source?.gameState) ? 15000 : 0,
    }
  );

  const {
    data: shiftData,
    isLoading: shiftsLoading,
    error: shiftError,
    mutate: retryShifts,
  } = useSWR<NhlShiftChartsResponse>(
    source && !isUpcoming && activeTab === "shifts" ? shiftsKey(gameId) : null,
    jsonFetcher,
    {
      refreshInterval: isGameLive(source) ? 30000 : 0,
      revalidateOnFocus: true,
      dedupingInterval: 10000,
    }
  );

  const liveShifts = activeTab === "shifts" && isGameLive(source);
  const previousLiveGame = useRef<string | null>(null);
  useEffect(() => {
    if (
      previousLiveGame.current === gameId &&
      activeTab === "shifts" &&
      isGameFinished(source)
    ) {
      void retryShifts();
    }
    previousLiveGame.current = liveShifts ? gameId : null;
  }, [activeTab, gameId, liveShifts, source, retryShifts]);

  if (isLoading && !data) {
    return (
      <div className="mx-auto w-full max-w-360 space-y-6 px-4 py-6 sm:px-6">
        <MatchSkeleton label="Loading Game Center" />
        <ListSkeleton rows={6} label="Loading game details" />
      </div>
    );
  }

  if (!source) {
    return (
      <div className="mx-auto w-full max-w-2xl space-y-4 px-4 py-8 sm:px-6">
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Unable to load game data</AlertTitle>
          <AlertDescription>
            Could not load details for game {gameId}.
          </AlertDescription>
        </Alert>
        <div className="flex items-center gap-2">
          <Button type="button" size="sm" onClick={() => void mutate()}>
            Retry
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/">
              <ArrowLeft className="size-3.5" />
              Back to scoreboard
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  const hasMatchupPreview = Boolean(
    landing?.matchup?.skaterComparison?.leaders?.length ||
      landing?.matchup?.goalieComparison ||
      landing?.skaterSeasonStats?.skaters?.length
  );

  const tabs: {
    id: GameCenterTab;
    label: string;
    icon: typeof LayoutDashboard;
    disabled?: boolean;
  }[] = [
    { id: "summary", label: "Overview", icon: LayoutDashboard },
    { id: "ice", label: "Shot map & momentum", icon: Crosshair },
    { id: "story", label: "Game Story", icon: Film },
    {
      id: "boxscore",
      label: "Box Score",
      icon: TableProperties,
      disabled: !hasBoxscorePlayers,
    },
    { id: "pbp", label: "Play-By-Play", icon: ListVideo },
    { id: "shifts", label: "Shift Chart", icon: Clock },
  ];

  const showTwoColumns = activeTab === "summary" || isUpcoming;
  const venue = source.venue?.default;
  const networks = getBroadcastNetworks(source.tvBroadcasts).join(" · ");

  return (
    <div className="mc-page mx-auto w-full max-w-360 space-y-6 px-4 sm:px-6">
      {/* Top breadcrumb + date/venue/TV meta + quick team links */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink href="/" transitionTypes={["nav-back"]}>
                  <span
                    onClick={() => {
                      if (typeof window !== "undefined") {
                        window.dispatchEvent(new Event(CLOSE_QUICK_VIEW_EVENT));
                      }
                    }}
                  >
                    Scores
                  </span>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>
                  {awayTeam?.abbrev ?? "Away"} @ {homeTeam?.abbrev ?? "Home"}
                </BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-muted-foreground">
            <LocalDateTime
              iso={source.startTimeUTC}
              options={{
                weekday: "short",
                month: "short",
                day: "numeric",
              }}
              fallback={source.gameDate}
            />
            {venue && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3 shrink-0" aria-hidden="true" />
                <span>{venue}</span>
              </span>
            )}
            {networks && (
              <span className="inline-flex items-center gap-1">
                <Tv className="size-3 shrink-0" aria-hidden="true" />
                <span>{networks}</span>
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {awayTeam?.abbrev && (
            <Button asChild variant="outline" size="xs">
              <Link href={`/teams/${awayTeam.abbrev}`}>
                {awayTeam.abbrev} hub
              </Link>
            </Button>
          )}
          {homeTeam?.abbrev && (
            <Button asChild variant="outline" size="xs">
              <Link href={`/teams/${homeTeam.abbrev}`}>
                {homeTeam.abbrev} hub
              </Link>
            </Button>
          )}
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Live updates paused</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center gap-3">
            <span>Showing the last available game state.</span>
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => void mutate()}
            >
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Full-Bleed Club-Branded Arena Hero */}
      <GameArenaHero
        source={source}
        awayTeam={awayTeam}
        homeTeam={homeTeam}
      />

      {/* Broadcast Underline Section Tabs */}
      {!isUpcoming && (
        <nav
          role="tablist"
          aria-label="Game Center sections"
          className="no-scrollbar sticky top-0 z-20 flex items-center gap-1 overflow-x-auto border-b border-border/70 bg-background pt-1"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                disabled={tab.disabled}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "-mb-px inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-t-lg border-b-2 px-3.5 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40",
                  active
                    ? "border-primary bg-primary/10 text-foreground"
                    : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span>
                  {tab.id === "ice" ? (
                    <>
                      Shot map
                      <span className="hidden md:inline"> &amp; momentum</span>
                    </>
                  ) : (
                    tab.label
                  )}
                </span>
              </button>
            );
          })}
        </nav>
      )}

      {/* 2-Column Overview / Preview OR Full-Width Deep-Dive Tabs */}
      <div
        className={
          showTwoColumns
            ? "grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(340px,1fr)]"
            : "min-w-0"
        }
      >
        <div className="min-w-0 space-y-6">
          {isUpcoming ? (
            hasMatchupPreview && landing ? (
              <MatchupPreview
                landing={landing}
                awayTeam={awayTeam}
                homeTeam={homeTeam}
              />
            ) : (
              <Card>
                <CardContent className="py-10 text-center text-sm text-muted-foreground">
                  Matchup preview details aren&apos;t available yet for this
                  game.
                </CardContent>
              </Card>
            )
          ) : (
            <ViewTransition
              key={activeTab}
              enter="fade-in"
              exit="fade-out"
              default="none"
            >
              <div className="space-y-6">
                {playError && ["ice", "pbp", "shifts"].includes(activeTab) && (
                  <Alert>
                    <AlertCircle />
                    <AlertDescription className="flex flex-wrap items-center gap-3">
                      <span>Play-by-play updates unavailable.</span>
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => void retryPlays()}
                      >
                        Retry plays
                      </Button>
                    </AlertDescription>
                  </Alert>
                )}

                {shiftError && activeTab === "shifts" && (
                  <Alert>
                    <AlertCircle />
                    <AlertDescription className="flex flex-wrap items-center gap-3">
                      <span>Shift updates unavailable.</span>
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => void retryShifts()}
                      >
                        Retry shifts
                      </Button>
                    </AlertDescription>
                  </Alert>
                )}

                {activeTab === "summary" && (
                  <>
                    <ScoringSummary
                      gameId={gameId}
                      landing={landing}
                      awayTeam={awayTeam}
                      homeTeam={homeTeam}
                      playByPlay={playByPlay}
                      shifts={shiftData?.data ?? []}
                    />

                    <PenaltiesSummary penalties={landing?.summary?.penalties} />

                    <ThreeStarsCard stars={landing?.summary?.threeStars} />
                  </>
                )}

                {activeTab === "ice" &&
                  (pbpLoading && !playByPlay ? (
                    <RinkSkeleton />
                  ) : playByPlay ? (
                    <div className="space-y-6">
                      <RinkShotMap playByPlay={playByPlay} />
                      <MomentumChart playByPlay={playByPlay} />
                    </div>
                  ) : (
                    <Card>
                      <CardContent className="py-10 text-center text-sm text-muted-foreground">
                        Shot map data isn&apos;t available for this game yet.
                      </CardContent>
                    </Card>
                  ))}

                {activeTab === "story" && (
                  <GameStoryRecap
                    gameId={gameId}
                    awayTeam={awayTeam}
                    homeTeam={homeTeam}
                    landing={landing}
                    rightRail={rightRail}
                  />
                )}

                {activeTab === "boxscore" && hasBoxscorePlayers && (
                  <BoxscoreSheet
                    awayTeam={awayTeam}
                    homeTeam={homeTeam}
                    awayStats={awayStats}
                    homeStats={homeStats}
                    awayScratches={rightRail?.gameInfo?.awayTeam?.scratches}
                    homeScratches={rightRail?.gameInfo?.homeTeam?.scratches}
                  />
                )}

                {activeTab === "pbp" &&
                  (pbpLoading && !playByPlay ? (
                    <ListSkeleton label="Loading play-by-play" rows={7} />
                  ) : playByPlay ? (
                    <PlayByPlayFeed playByPlay={playByPlay} />
                  ) : (
                    <Card>
                      <CardContent className="py-10 text-center text-sm text-muted-foreground">
                        Play-by-play data isn&apos;t available for this game yet.
                      </CardContent>
                    </Card>
                  ))}

                {activeTab === "shifts" &&
                  (shiftsLoading && !shiftData ? (
                    <TableSkeleton label="Loading shift chart" rows={9} />
                  ) : (
                    <ShiftChart
                      shifts={shiftData?.data ?? []}
                      playByPlay={playByPlay}
                      awayTeam={awayTeam}
                      homeTeam={homeTeam}
                    />
                  ))}
              </div>
            </ViewTransition>
          )}
        </div>

        {showTwoColumns && (
          <GameRightRail
            landing={landing}
            rightRail={rightRail}
            awayTeam={awayTeam}
            homeTeam={homeTeam}
            awayStats={awayStats}
            homeStats={homeStats}
            isUpcoming={isUpcoming}
          />
        )}
      </div>
    </div>
  );
}
