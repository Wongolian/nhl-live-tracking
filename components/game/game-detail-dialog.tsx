"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowUpRight, Loader2, X } from "lucide-react";
import useSWR from "swr";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { gameDetailsKey, playByPlayKey } from "@/lib/cacheKeys";
import { jsonFetcher } from "@/lib/fetcher";
import { isGameLive, isGameUpcoming } from "@/lib/gameStatus";
import type {
  NhlGameDetailsPayload,
  NhlPlayByPlayResponse,
  NhlScoreboardGame,
} from "@/lib/nhl";
import { cn } from "@/lib/utils";
import { BoxscoreSheet } from "./boxscore-sheet";
import { PeriodLinescoreCard } from "./game-extras";
import { GameHeroBanner } from "./game-hero-banner";
import { GameStatsBarCard } from "./game-right-rail";
import { MatchupPreview } from "./matchup-preview";
import { PenaltiesSummary } from "./penalties-summary";
import { RinkShotMap } from "./rink-shot-map";
import { ScoringSummary } from "./scoring-summary";

type ModalTab = "summary" | "boxscore" | "shotmap";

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

  const venueText =
    boxscore?.venue?.default ??
    landing?.venue?.default ??
    game.venue?.default ??
    "NHL Game Center";

  const modalTabs: { id: ModalTab; label: string; disabled?: boolean }[] = [
    { id: "summary", label: "Summary" },
    { id: "boxscore", label: "Box Score", disabled: !hasBoxscorePlayers },
    { id: "shotmap", label: "Shot Map" },
  ];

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
        className="flex max-h-[92dvh] w-[calc(100vw-0.75rem)] max-w-[1360px] flex-col gap-0 overflow-hidden p-0 sm:w-[calc(100vw-2rem)]"
      >
        {/* Top Modal Header + NHL Hero Banner + Underline Tabs */}
        <div className="shrink-0 space-y-3 border-b border-border bg-card px-3.5 pt-3.5 sm:px-6 sm:pt-4">
          <div className="flex min-w-0 items-center justify-between gap-2">
            <DialogTitle className="min-w-0 truncate text-xs font-medium text-muted-foreground sm:text-sm">
              {venueText}
            </DialogTitle>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <Button asChild size="sm">
                <Link
                  href={`/game/${gameId}`}
                  prefetch={true}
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

          <GameHeroBanner
            source={boxscore ?? landing ?? game}
            awayTeam={away}
            homeTeam={home}
            isUpcoming={isUpcoming}
            compact
          />

          {!isUpcoming && (
            <nav
              aria-label="Quick view sections"
              className="-mb-px flex items-center gap-6 overflow-x-auto pt-0.5"
            >
              {modalTabs.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    disabled={tab.disabled}
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      "shrink-0 cursor-pointer border-b-2 pb-2.5 text-xs font-semibold tracking-tight transition-colors outline-none disabled:cursor-not-allowed disabled:opacity-40 sm:text-sm",
                      active
                        ? "border-foreground text-foreground"
                        : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          )}
          {isUpcoming && <div className="h-1" />}
        </div>

        {/* Spacious Scrollable Body */}
        <div className="min-h-0 flex-1 overflow-y-auto bg-background/40 p-3.5 sm:p-6">
          {isLoading && (
            <div className="space-y-4 py-2">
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
                <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_330px] xl:grid-cols-[minmax(0,1fr)_360px]">
                  <div className="min-w-0 space-y-5">
                    <ScoringSummary
                      landing={landing}
                      fallbackGoals={game.goals ?? []}
                      awayTeam={away}
                      homeTeam={home}
                    />
                    <PenaltiesSummary penalties={landing?.summary?.penalties} />
                  </div>

                  <div className="min-w-0 space-y-4 lg:sticky lg:top-0">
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
                  <p className="py-10 text-center text-sm text-muted-foreground">
                    Shot map data isn&apos;t available for this game yet.
                  </p>
                ))}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
