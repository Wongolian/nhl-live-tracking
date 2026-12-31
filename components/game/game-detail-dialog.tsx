"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, X } from "lucide-react";
import useSWR from "swr";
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
import { ListSkeleton, RinkSkeleton } from "@/components/ui/loading-skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { gameDetailsKey, playByPlayKey } from "@/lib/cacheKeys";
import { jsonFetcher } from "@/lib/fetcher";
import { getTeamSituationTag } from "@/lib/game-helpers";
import { getGameStatusLabel, isGameLive, isGameUpcoming } from "@/lib/gameStatus";
import type {
  NhlGameDetailsPayload,
  NhlPlayByPlayResponse,
  NhlScoreboardGame,
} from "@/lib/nhl";
import { getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { GameArenaHero } from "./game-arena-hero";
import { MatchStatsCard } from "./game-right-rail";
import { PenaltiesSummary } from "./penalties-summary";
import { ScoringSummary } from "./scoring-summary";

const BoxscoreSheet = dynamic(() =>
  import("./boxscore-sheet").then((m) => m.BoxscoreSheet)
);
const MatchupPreview = dynamic(() =>
  import("./matchup-preview").then((m) => m.MatchupPreview)
);
const RinkShotMap = dynamic(() =>
  import("./rink-shot-map").then((m) => m.RinkShotMap)
);

type ModalTab = "summary" | "shotmap" | "boxscore";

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
  const isDark = useIsDarkTheme();
  const [activeTab, setActiveTab] = useState<ModalTab>("summary");
  const [scrolled, setScrolled] = useState(false);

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
    }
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
      homeStats?.defense?.length
  );

  const upcoming = isGameUpcoming(source);
  const live = isGameLive(source);
  const situation = source.situation ?? game.situation ?? null;
  const awayTag = live ? getTeamSituationTag(situation, "away") : null;
  const homeTag = live ? getTeamSituationTag(situation, "home") : null;
  const statusLabel = getGameStatusLabel(source) ?? "";
  const venue = source.venue?.default ?? "";

  const { data: playByPlay, isLoading: pbpLoading } =
    useSWR<NhlPlayByPlayResponse>(
      open && !upcoming && activeTab === "shotmap"
        ? playByPlayKey(gameId)
        : null,
      jsonFetcher,
      {
        refreshInterval: live ? 15000 : 0,
        revalidateOnFocus: false,
      }
    );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setActiveTab("summary");
          setScrolled(false);
        }
        onOpenChange(next);
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[92vh] w-[95vw] max-w-6xl flex-col gap-0 overflow-hidden p-0"
        onClick={(e) => {
          if (
            !e.metaKey &&
            !e.ctrlKey &&
            !e.shiftKey &&
            (e.target as Element).closest('a[href^="/"]')
          ) {
            setActiveTab("summary");
            setScrolled(false);
            onOpenChange(false);
          }
        }}
      >
        <DialogHeader className="sr-only">
          <DialogTitle>
            {away.abbrev} at {home.abbrev} · Quick view
          </DialogTitle>
          <DialogDescription>Game summary and statistics</DialogDescription>
        </DialogHeader>

        {/* Sticky Compact Top Bar (switches to Mini Score Bug on scroll) */}
        <div className="shrink-0 border-b border-border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
            {scrolled ? (
              <div className="flex min-w-0 items-center gap-2 text-xs">
                <Image
                  unoptimized
                  src={getTeamLogoUrl(away.abbrev, isDark ? "dark" : "light")}
                  alt=""
                  width={20}
                  height={20}
                  className="size-5 shrink-0 object-contain"
                />
                <span className="font-extrabold text-foreground">
                  {away.abbrev}
                </span>
                {awayTag && (
                  <Badge
                    variant="warning"
                    className="px-1 py-0 text-[0.5625rem] font-extrabold uppercase"
                  >
                    {awayTag}
                  </Badge>
                )}
                <span className="text-base font-black tabular-nums text-foreground">
                  {upcoming ? "–" : (away.score ?? 0)}
                </span>
                <Badge
                  variant={live ? "live-solid" : "secondary"}
                  className="px-1.5 py-0 text-[0.625rem] font-bold uppercase tabular-nums"
                >
                  {statusLabel || "LIVE"}
                </Badge>
                <span className="text-base font-black tabular-nums text-foreground">
                  {upcoming ? "–" : (home.score ?? 0)}
                </span>
                <span className="font-extrabold text-foreground">
                  {home.abbrev}
                </span>
                {homeTag && (
                  <Badge
                    variant="warning"
                    className="px-1 py-0 text-[0.5625rem] font-extrabold uppercase"
                  >
                    {homeTag}
                  </Badge>
                )}
                <Image
                  unoptimized
                  src={getTeamLogoUrl(home.abbrev, isDark ? "dark" : "light")}
                  alt=""
                  width={20}
                  height={20}
                  className="size-5 shrink-0 object-contain"
                />
              </div>
            ) : (
              <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
                <span className="truncate font-bold text-foreground">
                  {away.abbrev} @ {home.abbrev}
                </span>
                {venue && (
                  <>
                    <span aria-hidden="true">•</span>
                    <span className="truncate">{venue}</span>
                  </>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-1.5">
              {!upcoming && (
                <div
                  role="tablist"
                  aria-label="Quick view sections"
                  className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/40 p-1"
                >
                  {(
                    [
                      { id: "summary", label: "Summary", disabled: false },
                      { id: "shotmap", label: "Shot Map", disabled: false },
                      {
                        id: "boxscore",
                        label: "Box",
                        disabled: !hasBoxscorePlayers,
                      },
                    ] as const
                  ).map((tab) => (
                    <Button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={activeTab === tab.id}
                      disabled={tab.disabled}
                      variant={activeTab === tab.id ? "secondary" : "ghost"}
                      onClick={() => setActiveTab(tab.id)}
                      className="h-9 touch-manipulation px-3 text-xs font-bold"
                    >
                      {tab.label}
                    </Button>
                  ))}
                </div>
              )}

              <Button
                asChild
                variant="secondary"
                className="h-10 shrink-0 touch-manipulation gap-1 px-3 text-xs font-bold"
              >
                <Link href={`/game/${gameId}`}>
                  <span>Game Center</span>
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </Link>
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="h-10 shrink-0 touch-manipulation gap-1.5 px-3"
              >
                <X className="size-4" />
                Close
              </Button>
            </div>
          </div>
        </div>

        {/* Scrollable Modal Content */}
        <div
          onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 32)}
          className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5"
        >
          <GameArenaHero
            source={source}
            awayTeam={away}
            homeTeam={home}
            compact
          />

          {error && (
            <div role="alert" className="flex items-center gap-3 text-sm">
              <span>Game feed unavailable.</span>
              <Button size="xs" variant="outline" onClick={() => void mutate()}>
                Retry
              </Button>
            </div>
          )}

          {isLoading && !data ? (
            <div className="space-y-4">
              <Skeleton className="h-36 w-full rounded-xl" />
              <ListSkeleton rows={5} label="Loading game details" />
            </div>
          ) : upcoming ? (
            landing && (landing.matchup || landing.skaterSeasonStats) ? (
              <MatchupPreview
                landing={landing}
                awayTeam={away}
                homeTeam={home}
                compactRoster
              />
            ) : (
              <Card className="p-8 text-center text-sm text-muted-foreground">
                Pregame statistics are pending.
              </Card>
            )
          ) : (
            <>
              {activeTab === "summary" && (
                <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
                  <div className="min-w-0 space-y-4">
                    <ScoringSummary
                      gameId={gameId}
                      landing={landing}
                      fallbackGoals={game.goals ?? []}
                      awayTeam={away}
                      homeTeam={home}
                    />
                    <PenaltiesSummary penalties={landing?.summary?.penalties} />
                  </div>

                  <div className="space-y-4">
                    <MatchStatsCard
                      landing={landing}
                      rightRail={rightRail}
                      awayTeam={away}
                      homeTeam={home}
                      awayStats={awayStats}
                      homeStats={homeStats}
                    />
                  </div>
                </div>
              )}

              {activeTab === "shotmap" &&
                (playByPlay ? (
                  <RinkShotMap playByPlay={playByPlay} />
                ) : pbpLoading ? (
                  <RinkSkeleton />
                ) : (
                  <Card className="p-8 text-center text-sm text-muted-foreground">
                    Shot map unavailable.
                  </Card>
                ))}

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
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
