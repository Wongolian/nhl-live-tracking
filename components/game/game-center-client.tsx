"use client";

import { startTransition, useState, ViewTransition } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { AlertCircle, ArrowLeft, Loader2 } from "lucide-react";
import useSWR from "swr";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { gameDetailsKey, playByPlayKey, shiftsKey } from "@/lib/cacheKeys";
import { jsonFetcher } from "@/lib/fetcher";
import { isGameLive, isGameUpcoming } from "@/lib/gameStatus";
import type {
  NhlGameDetailsPayload,
  NhlPlayByPlayResponse,
  NhlShiftChartsResponse,
} from "@/lib/nhl";

import { ThreeStarsCard } from "./game-extras";
import { GameHeroBanner } from "./game-hero-banner";
import { GameRightRail } from "./game-right-rail";
import { MomentumChart } from "./momentum-chart";
import { PenaltiesSummary } from "./penalties-summary";
import { RinkShotMap } from "./rink-shot-map";
import { ScoringSummary } from "./scoring-summary";

const BoxscoreSheet = dynamic(
  () => import("./boxscore-sheet").then((m) => m.BoxscoreSheet),
  {
    ssr: false,
    loading: () => <Skeleton className="h-96 w-full rounded-2xl" />,
  },
);

const GameStoryRecap = dynamic(
  () => import("./game-story-recap").then((m) => m.GameStoryRecap),
  {
    ssr: false,
    loading: () => <Skeleton className="h-96 w-full rounded-2xl" />,
  },
);

const MatchupPreview = dynamic(
  () => import("./matchup-preview").then((m) => m.MatchupPreview),
  {
    ssr: false,
    loading: () => <Skeleton className="h-96 w-full rounded-2xl" />,
  },
);

const PlayByPlayFeed = dynamic(
  () => import("./play-by-play-feed").then((m) => m.PlayByPlayFeed),
  {
    ssr: false,
    loading: () => <Skeleton className="h-96 w-full rounded-2xl" />,
  },
);

const ShiftChart = dynamic(
  () => import("./shift-chart").then((m) => m.ShiftChart),
  {
    ssr: false,
    loading: () => <Skeleton className="h-96 w-full rounded-2xl" />,
  },
);

type GameCenterTab = "summary" | "story" | "boxscore" | "pbp" | "shifts";

export function GameCenterClient({ gameId }: { gameId: string }) {
  const [activeTab, setActiveTab] = useState<GameCenterTab>("summary");

  const { data, error, isLoading } = useSWR<NhlGameDetailsPayload>(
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
    },
  );

  const landing = data?.landing ?? null;
  const boxscore = data?.boxscore ?? null;
  const rightRail = data?.rightRail ?? null;
  const source = landing ?? boxscore;
  const isUpcoming = isGameUpcoming(source);

  const { data: playByPlay, isLoading: pbpLoading } =
    useSWR<NhlPlayByPlayResponse>(
      source && !isUpcoming && ["summary", "pbp", "shifts"].includes(activeTab)
        ? playByPlayKey(gameId)
        : null,
      jsonFetcher,
      {
        revalidateOnFocus: true,
        revalidateIfStale: false,
        dedupingInterval: 5000,
        refreshInterval: (latestData) =>
          isGameLive(latestData?.gameState ?? source?.gameState) ? 15000 : 0,
      },
    );

  const { data: shiftData, isLoading: shiftsLoading } =
    useSWR<NhlShiftChartsResponse>(
      gameId && !isUpcoming && activeTab === "shifts"
        ? shiftsKey(gameId)
        : null,
      jsonFetcher,
      {
        revalidateOnFocus: false,
        dedupingInterval: 30000,
      },
    );

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-360 space-y-5 px-3 py-6 sm:px-5 lg:px-6">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="size-3.5 animate-spin" />
          <span>Loading Game Center…</span>
        </div>
        <Skeleton className="h-32 w-full rounded-2xl" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-4">
            <Skeleton className="h-80 w-full rounded-2xl" />
            <Skeleton className="h-64 w-full rounded-2xl" />
          </div>
          <div className="space-y-4">
            <Skeleton className="h-40 w-full rounded-2xl" />
            <Skeleton className="h-96 w-full rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  if (!landing && !boxscore) {
    return (
      <div className="mx-auto w-full max-w-2xl space-y-4 px-3 py-8 sm:px-5">
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Unable to load game data</AlertTitle>
          <AlertDescription>
            Could not load details for game {gameId}.
          </AlertDescription>
        </Alert>
        <Button asChild variant="outline" size="sm">
          <Link href="/">
            <ArrowLeft className="size-3.5" />
            Back to scoreboard
          </Link>
        </Button>
      </div>
    );
  }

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
    homeStats?.defense?.length,
  );

  const hasMatchupPreview = Boolean(
    landing?.matchup?.skaterComparison?.leaders?.length ||
    landing?.matchup?.goalieComparison ||
    landing?.skaterSeasonStats?.skaters?.length,
  );

  const tabs: { id: GameCenterTab; label: string; disabled?: boolean }[] = [
    { id: "summary", label: "Summary" },
    { id: "story", label: "Game Story" },
    { id: "boxscore", label: "Box Score", disabled: !hasBoxscorePlayers },
    { id: "pbp", label: "Play-By-Play" },
    { id: "shifts", label: "Shift Chart" },
  ];

  return (
    <div className="wrap studio game-studio">
      <div className="section-top">
        <h1>{isUpcoming ? "Game preview" : "Game Center"}</h1>
        <Link href="/">All scores →</Link>
      </div>
      {error && (
        <p role="alert">
          Live updates paused. Showing the last available score.
        </p>
      )}
      <GameHeroBanner
        source={source}
        awayTeam={awayTeam}
        homeTeam={homeTeam}
        isUpcoming={isUpcoming}
        showBroadcasts
        linescorePeriods={
          rightRail?.linescore?.byPeriod ??
          landing?.summary?.linescore?.byPeriod ??
          []
        }
      />

      {!isUpcoming && (
        <nav className="switch-row" aria-label="Game Center sections">
          {tabs.map((t) => (
            <button
              key={t.id}
              disabled={t.disabled}
              aria-pressed={activeTab === t.id}
              onClick={() => startTransition(() => setActiveTab(t.id))}
            >
              {t.label}
            </button>
          ))}
        </nav>
      )}
      <div
        className={
          activeTab === "summary" || isUpcoming ? "game-columns" : "min-w-0"
        }
      >
        {/* Left Main Column */}
        <div className="min-w-0 space-y-5">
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
              <div className="space-y-5">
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

                    {pbpLoading && !playByPlay ? (
                      <Skeleton className="h-80 w-full rounded-2xl" />
                    ) : playByPlay ? (
                      <>
                        <RinkShotMap playByPlay={playByPlay} />
                        <MomentumChart playByPlay={playByPlay} />
                      </>
                    ) : null}

                    <ThreeStarsCard stars={landing?.summary?.threeStars} />
                  </>
                )}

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
                    <Skeleton className="h-96 w-full rounded-2xl" />
                  ) : playByPlay ? (
                    <PlayByPlayFeed playByPlay={playByPlay} />
                  ) : (
                    <Card>
                      <CardContent className="py-10 text-center text-sm text-muted-foreground">
                        Play-by-play data isn&apos;t available for this game
                        yet.
                      </CardContent>
                    </Card>
                  ))}

                {activeTab === "shifts" &&
                  (shiftsLoading && !shiftData ? (
                    <Skeleton className="h-96 w-full rounded-2xl" />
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

        {/* Right Persistent Sticky Rail (Linescore, Shots/Period, 8-Stat Game Stats, Season Series, Game Info) */}
        {(activeTab === "summary" || isUpcoming) && (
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
