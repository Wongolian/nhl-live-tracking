"use client";

import { useState } from "react";
import dynamic from "next/dynamic";

import useSWR from "swr";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { MatchSkeleton, RinkSkeleton } from "@/components/ui/loading-skeletons";
import { Button } from "@/components/ui/button";
import { gameDetailsKey, playByPlayKey } from "@/lib/cacheKeys";
import { jsonFetcher } from "@/lib/fetcher";
import { isGameLive, isGameUpcoming } from "@/lib/gameStatus";
import type {
  NhlGameDetailsPayload,
  NhlScoreboardGame,
  NhlPlayByPlayResponse,
} from "@/lib/nhl";
import { MatchBoard } from "./match-board";
import { ScoringSummary } from "./scoring-summary";
import { PenaltiesSummary } from "./penalties-summary";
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
        className="mc-dialog"
        aria-describedby={undefined}
        onClick={(e) => {
          if (
            !e.metaKey &&
            !e.ctrlKey &&
            !e.shiftKey &&
            (e.target as Element).closest('a[href^="/"]')
          )
            onOpenChange(false);
        }}
      >
        <DialogTitle className="sr-only">
          {away.abbrev} at {home.abbrev} · Quick view
        </DialogTitle>
        <MatchBoard
          ticket
          source={source}
          away={away}
          home={home}
          goals={
            rightRail?.linescore?.byPeriod ??
            landing?.summary?.linescore?.byPeriod
          }
          shots={rightRail?.shotsByPeriod}
        />
        <div className="mc-reader">
          {!upcoming ? (
            <div
              className="mc-sections"
              role="group"
              aria-label="Quick view sections"
            >
              {Object.entries({
                summary: "Events",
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
          ) : (
            <h2 className="mc-preview-title">Matchup preview</h2>
          )}
          <div
            className="mc-contents"
            key={activeTab}
            tabIndex={0}
            role="region"
            aria-label="Game details"
          >
            {error && (
              <div role="alert">
                Game feed unavailable.{" "}
                <Button onClick={() => void mutate()}>Retry</Button>
              </div>
            )}
            {isLoading && !data ? (
              <MatchSkeleton label="Loading game details" />
            ) : upcoming ? (
              landing && (landing.matchup || landing.skaterSeasonStats) ? (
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
                {activeTab === "summary" && (
                  <>
                    <ScoringSummary
                      gameId={gameId}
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
                    <RinkSkeleton />
                  ) : (
                    <p>Shot map unavailable.</p>
                  ))}
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
