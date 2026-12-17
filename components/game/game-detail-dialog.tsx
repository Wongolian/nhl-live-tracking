"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import useSWR from "swr";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { gameDetailsKey, playByPlayKey } from "@/lib/cacheKeys";
import { jsonFetcher } from "@/lib/fetcher";
import { isGameLive, isGameUpcoming } from "@/lib/gameStatus";
import type {
  NhlGameDetailsPayload,
  NhlScoreboardGame,
  NhlPlayByPlayResponse,
} from "@/lib/nhl";
import { GameHeroBanner } from "./game-hero-banner";
import { ScoringSummary } from "./scoring-summary";
import { PenaltiesSummary } from "./penalties-summary";
import { PeriodLinescoreCard } from "./game-extras";
import { GameStatsBarCard } from "./game-right-rail";

const BoxscoreSheet = dynamic(() =>
  import("./boxscore-sheet").then((m) => m.BoxscoreSheet),
);
const MatchupPreview = dynamic(() =>
  import("./matchup-preview").then((m) => m.MatchupPreview),
);
const RinkShotMap = dynamic(() =>
  import("./rink-shot-map").then((m) => m.RinkShotMap),
);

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
  const [activeTab, setActiveTab] = useState("summary");

  const { data, error, isLoading, mutate } = useSWR<NhlGameDetailsPayload>(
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
        return isGameLive(state) ? 15000 : isGameUpcoming(state) ? 60000 : 0;
      },
    },
  );

  const boxscore = data?.boxscore ?? null;
  const landing = data?.landing ?? null;
  const rightRail = data?.rightRail ?? null;
  const source = boxscore ?? landing ?? game;

  const away = boxscore?.awayTeam ?? landing?.awayTeam ?? game.awayTeam;
  const home = boxscore?.homeTeam ?? landing?.homeTeam ?? game.homeTeam;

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

  const upcoming = isGameUpcoming(source);
  const { data: playByPlay, isLoading: pbpLoading } =
    useSWR<NhlPlayByPlayResponse>(
      open && !upcoming && activeTab === "shotmap"
        ? playByPlayKey(gameId)
        : null,
      jsonFetcher,
      {
        refreshInterval: isGameLive(source) ? 15000 : 0,
        revalidateOnFocus: false,
      },
    );
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="quick-panel"
        aria-describedby={undefined}
        onClick={(e) => {
          if ((e.target as Element).closest("a[href]")) onOpenChange(false);
        }}
      >
        <div className="quick-title">
          <DialogTitle>
            {away.abbrev} at {home.abbrev}
          </DialogTitle>
          <Link href={"/game/" + gameId}>Game Center ↗</Link>
        </div>
        <div className="quick-body">
          <GameHeroBanner
            source={source}
            awayTeam={away}
            homeTeam={home}
            compact
            isUpcoming={upcoming}
            showBroadcasts
            linescorePeriods={
              rightRail?.linescore?.byPeriod ??
              landing?.summary?.linescore?.byPeriod
            }
          />
          {error && (
            <div role="alert">
              Game feed unavailable.{" "}
              <Button onClick={() => void mutate()}>Retry</Button>
            </div>
          )}
          {isLoading && !data ? (
            <Skeleton className="h-48" />
          ) : upcoming ? (
            landing?.matchup ? (
              <MatchupPreview
                landing={landing}
                awayTeam={away}
                homeTeam={home}
                compactRoster
              />
            ) : (
              <p>Pregame statistics are pending.</p>
            )
          ) : (
            <>
              <div className="switch-row">
                {Object.entries({
                  summary: "Summary",
                  stats: "Team stats",
                  boxscore: "Box score",
                  shotmap: "Shot map",
                }).map(([key, label]) => (
                  <button
                    key={key}
                    disabled={key === "boxscore" && !hasBoxscorePlayers}
                    aria-pressed={activeTab === key}
                    onClick={() => setActiveTab(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {activeTab === "summary" && (
                <>
                  <ScoringSummary
                    landing={landing}
                    fallbackGoals={game.goals ?? []}
                    awayTeam={away}
                    homeTeam={home}
                  />
                  <PenaltiesSummary penalties={landing?.summary?.penalties} />
                </>
              )}
              {activeTab === "stats" && (
                <>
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
                </>
              )}
              {activeTab === "boxscore" && (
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
                (playByPlay ? (
                  <RinkShotMap playByPlay={playByPlay} />
                ) : pbpLoading ? (
                  <Skeleton className="h-52" />
                ) : (
                  <p>Shot map unavailable.</p>
                ))}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
