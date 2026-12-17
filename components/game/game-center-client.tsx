"use client";

import { ViewTransition } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { AlertCircle, ArrowLeft } from "lucide-react";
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

import { GameCenterFallback } from "./game-center-fallback";
import { ThreeStarsCard } from "./game-extras";
import { MatchBoard } from "./match-board";
import { useSearchParams } from "next/navigation";
import { GameRightRail, GameStatsBarCard } from "./game-right-rail";

import { PenaltiesSummary } from "./penalties-summary";

import { ScoringSummary } from "./scoring-summary";

const RinkShotMap = dynamic(
  () => import("./rink-shot-map").then((m) => m.RinkShotMap),
  { loading: () => <Skeleton className="h-80" /> },
);
const MomentumChart = dynamic(() =>
  import("./momentum-chart").then((m) => m.MomentumChart),
);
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

type GameCenterTab =
  "summary" | "story" | "boxscore" | "pbp" | "shifts" | "ice";

export function GameCenterClient({ gameId }: { gameId: string }) {
  const params = useSearchParams();
  const requested = params.get("section");
  function setActiveTab(id: GameCenterTab) {
    const query = new URLSearchParams(params);
    if (id === "summary") query.delete("section");
    else query.set("section", id);
    window.history.replaceState(
      null,
      "",
      window.location.pathname + (query.size ? "?" + query : ""),
    );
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
    },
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
    homeStats?.defense?.length,
  );

  const activeTab: GameCenterTab =
    requested === "story" ||
    requested === "pbp" ||
    requested === "shifts" ||
    requested === "ice" ||
    (requested === "boxscore" && hasBoxscorePlayers)
      ? requested
      : "summary";

  const { data: playByPlay, isLoading: pbpLoading } =
    useSWR<NhlPlayByPlayResponse>(
      source && !isUpcoming && ["ice", "pbp", "shifts"].includes(activeTab)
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
      source && !isUpcoming && activeTab === "shifts"
        ? shiftsKey(gameId)
        : null,
      jsonFetcher,
      {
        revalidateOnFocus: false,
        dedupingInterval: 30000,
      },
    );

  if (isLoading && !data) return <GameCenterFallback />;

  if (!source) {
    return (
      <div className="mx-auto w-full max-w-2xl space-y-4 px-3 py-8 sm:px-5">
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Unable to load game data</AlertTitle>
          <AlertDescription>
            Could not load details for game {gameId}.
          </AlertDescription>
        </Alert>
        <Button onClick={() => void mutate()}>Retry</Button>
        <Button asChild variant="outline" size="sm">
          <Link href="/">
            <ArrowLeft className="size-3.5" />
            Back to scoreboard
          </Link>
        </Button>
      </div>
    );
  }

  const hasMatchupPreview = Boolean(
    landing?.matchup?.skaterComparison?.leaders?.length ||
    landing?.matchup?.goalieComparison ||
    landing?.skaterSeasonStats?.skaters?.length,
  );

  const tabs: { id: GameCenterTab; label: string; disabled?: boolean }[] = [
    { id: "summary", label: "Overview" },
    { id: "ice", label: "Shot map & momentum" },
    { id: "story", label: "Game Story" },
    { id: "boxscore", label: "Box Score", disabled: !hasBoxscorePlayers },
    { id: "pbp", label: "Play-By-Play" },
    { id: "shifts", label: "Shift Chart" },
  ];

  return (
    <div className="wrap mc-page">
      <header className="mc-heading">
        <Link href="/">
          <ArrowLeft size={16} aria-hidden="true" />
          Scores
        </Link>
        <h1>{isUpcoming ? "Game preview" : "Game Center"}</h1>
        <small>
          {awayTeam?.abbrev} at {homeTeam?.abbrev}
        </small>
      </header>
      {error && (
        <p role="alert">
          Live updates paused. Showing the last available score.{" "}
          <button onClick={() => void mutate()}>Retry</button>
        </p>
      )}
      <MatchBoard
        source={source}
        away={awayTeam}
        home={homeTeam}
        goals={
          rightRail?.linescore?.byPeriod ??
          landing?.summary?.linescore?.byPeriod
        }
        shots={rightRail?.shotsByPeriod}
      />
      {!isUpcoming && (
        <nav className="mc-sections" aria-label="Game Center sections">
          {tabs.map((t) => (
            <button
              key={t.id}
              disabled={t.disabled}
              aria-pressed={activeTab === t.id}
              onClick={() => setActiveTab(t.id)}
            >
              {t.id === "ice" ? (
                <>
                  Shot map
                  <span className="hidden md:inline"> &amp; momentum</span>
                </>
              ) : (
                t.label
              )}
            </button>
          ))}
        </nav>
      )}
      <div
        className={
          activeTab === "summary" || isUpcoming ? "mc-columns" : "min-w-0"
        }
      >
        {/* Left Main Column */}
        <div className="mc-main min-w-0">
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
                    />

                    <PenaltiesSummary penalties={landing?.summary?.penalties} />

                    <ThreeStarsCard stars={landing?.summary?.threeStars} />
                  </>
                )}
                {activeTab === "ice" &&
                  (pbpLoading && !playByPlay ? (
                    <Skeleton className="h-80 w-full rounded-2xl" />
                  ) : playByPlay ? (
                    <>
                      <RinkShotMap playByPlay={playByPlay} />
                      <MomentumChart playByPlay={playByPlay} />
                    </>
                  ) : (
                    <p className="mc-muted">Shot data unavailable.</p>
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

        {(activeTab === "summary" || isUpcoming) && (
          <div className="mc-insights">
            {!isUpcoming && (
              <GameStatsBarCard
                awayTeam={awayTeam}
                homeTeam={homeTeam}
                teamGameStats={rightRail?.teamGameStats}
                awayStats={awayStats}
                homeStats={homeStats}
              />
            )}
            <GameRightRail
              landing={landing}
              rightRail={rightRail}
              awayTeam={awayTeam}
              homeTeam={homeTeam}
              isUpcoming={isUpcoming}
            />
          </div>
        )}
      </div>
    </div>
  );
}
