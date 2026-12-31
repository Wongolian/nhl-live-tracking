"use client";

import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useState,
  ViewTransition,
} from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { AlertCircle, CalendarOff } from "lucide-react";
import useSWR from "swr";
import {
  CLOSE_QUICK_VIEW_EVENT,
  OPEN_QUICK_VIEW_EVENT,
} from "@/components/layout/score-ticker-bar";
import { PreGameWirePanel } from "@/components/news/pregame-wire-panel";
import { WatchlistTonightStrip } from "@/components/watchlist/watchlist-tonight-strip";
import { FeaturedGames } from "./featured-games";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { ScoreboardSkeleton } from "@/components/ui/loading-skeletons";
import { DATE_REGEX, scoresKey } from "@/lib/cacheKeys";
import { setStoredFavoriteTeam, useFavoriteTeam } from "@/lib/favorites";
import { jsonFetcher } from "@/lib/fetcher";
import {
  areAllGamesFinished,
  getGameSortPriority,
  isGameFinished,
  isGameLive,
  isGameUpcoming,
} from "@/lib/gameStatus";
import type { NhlScoreboardGame, NhlScoreboardResponse } from "@/lib/nhl";
import { GameCard } from "./game-card";
import {
  ScoreboardToolbar,
  type ScoreboardStatusFilter,
} from "./scoreboard-toolbar";

const loadGameDetailDialog = () =>
  import("@/components/game/game-detail-dialog").then((m) => ({
    default: m.GameDetailDialog,
  }));

const GameDetailDialog = dynamic(loadGameDetailDialog, { ssr: false });

function hasFavoriteTeam(
  game: NhlScoreboardGame,
  favoriteTeam: string | null
): boolean {
  if (!favoriteTeam) return false;
  return (
    game.awayTeam.abbrev === favoriteTeam ||
    game.homeTeam.abbrev === favoriteTeam
  );
}

function GameGrid({
  games,
  favoriteTeam,
  onToggleFavorite,
  onOpenGame,
  onPreloadModal,
}: {
  games: NhlScoreboardGame[];
  favoriteTeam: string | null;
  onToggleFavorite: (abbrev: string) => void;
  onOpenGame: (game: NhlScoreboardGame) => void;
  onPreloadModal: () => void;
}) {
  return (
    <div className="ot-list" data-count={games.length}>
      {games.map((game) => (
        <ViewTransition key={game.id}>
          <GameCard
            game={game}
            favoriteTeam={favoriteTeam}
            onToggleFavorite={onToggleFavorite}
            onOpenGame={onOpenGame}
            onPreloadModal={onPreloadModal}
          />
        </ViewTransition>
      ))}
    </div>
  );
}

export function ScoreboardClient() {
  const searchParams = useSearchParams();
  const favoriteTeam = useFavoriteTeam();

  const [onlyFavorite, setOnlyFavorite] = useState(false);
  const [statusFilter, setStatusFilter] =
    useState<ScoreboardStatusFilter>("all");
  const [activeGameSnapshot, setActiveGameSnapshot] =
    useState<NhlScoreboardGame | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const rawDateParam = searchParams.get("date");
  const selectedDate =
    rawDateParam && DATE_REGEX.test(rawDateParam) ? rawDateParam : null;

  const handleToggleFavorite = (abbrev: string) => {
    if (!abbrev) return;
    startTransition(() => {
      const next = favoriteTeam === abbrev ? null : abbrev;
      setStoredFavoriteTeam(next);
      if (!next) setOnlyFavorite(false);
    });
  };

  const { data, error, isValidating } = useSWR<NhlScoreboardResponse>(
    scoresKey(selectedDate),
    jsonFetcher,
    {
      refreshInterval: (latestData) => {
        const latestGames = latestData?.games ?? [];
        if (areAllGamesFinished(latestGames)) return 0;
        return latestGames.some(isGameLive) ? 15000 : 60000;
      },
      revalidateOnFocus: true,
      revalidateIfStale: false,
      dedupingInterval: 5000,
    }
  );

  // Preserve previous slate only while an uncached date fetch is in flight,
  // without overriding fresh SSR fallback data.
  const [previousData, setPreviousData] = useState<
    NhlScoreboardResponse | undefined
  >(data);
  if (data && data !== previousData) {
    setPreviousData(data);
  }
  const displayData = error ? data : (data ?? previousData);

  const games = useMemo(() => displayData?.games ?? [], [displayData?.games]);
  const allFinished = areAllGamesFinished(games);

  const activeGame = useMemo(() => {
    if (!activeGameSnapshot) return null;
    return (
      games.find((g) => g.id === activeGameSnapshot.id) ?? activeGameSnapshot
    );
  }, [activeGameSnapshot, games]);

  const handleOpenGame = useCallback((game: NhlScoreboardGame) => {
    setActiveGameSnapshot(game);
    setIsModalOpen(true);
  }, []);

  const handleCloseModal = useCallback(() => {
    setIsModalOpen(false);
    setActiveGameSnapshot(null);
  }, []);

  const handlePreloadModal = useCallback(() => {
    void loadGameDetailDialog();
  }, []);

  // Bridge clicks from the persistent ScoreTickerBar into the Quick-View dialog,
  // and always dismiss the modal on home/back navigation or popstate.
  useEffect(() => {
    const onOpenFromTicker = (event: Event) => {
      const customEvent = event as CustomEvent<NhlScoreboardGame>;
      if (customEvent.detail) {
        handleOpenGame(customEvent.detail);
      }
    };
    const onClose = () => {
      handleCloseModal();
    };
    window.addEventListener(OPEN_QUICK_VIEW_EVENT, onOpenFromTicker);
    window.addEventListener(CLOSE_QUICK_VIEW_EVENT, onClose);
    window.addEventListener("popstate", onClose);
    return () => {
      window.removeEventListener(OPEN_QUICK_VIEW_EVENT, onOpenFromTicker);
      window.removeEventListener(CLOSE_QUICK_VIEW_EVENT, onClose);
      window.removeEventListener("popstate", onClose);
    };
  }, [handleOpenGame, handleCloseModal]);

  const sortedFavoriteFiltered = useMemo(() => {
    const filtered =
      onlyFavorite && favoriteTeam
        ? games.filter((g) => hasFavoriteTeam(g, favoriteTeam))
        : games;

    return [...filtered].sort((a, b) => {
      const favA = hasFavoriteTeam(a, favoriteTeam) ? 0 : 1;
      const favB = hasFavoriteTeam(b, favoriteTeam) ? 0 : 1;
      if (favA !== favB) return favA - favB;

      const priorityDiff =
        getGameSortPriority(a.gameState) - getGameSortPriority(b.gameState);
      if (priorityDiff !== 0) return priorityDiff;

      const timeA = a.startTimeUTC ? Date.parse(a.startTimeUTC) : 0;
      const timeB = b.startTimeUTC ? Date.parse(b.startTimeUTC) : 0;
      if (timeA !== timeB) return timeA - timeB;

      return a.id - b.id;
    });
  }, [games, favoriteTeam, onlyFavorite]);

  const liveGames = useMemo(
    () => sortedFavoriteFiltered.filter(isGameLive),
    [sortedFavoriteFiltered]
  );
  const upcomingGames = useMemo(
    () => sortedFavoriteFiltered.filter(isGameUpcoming),
    [sortedFavoriteFiltered]
  );
  const finalGames = useMemo(
    () => sortedFavoriteFiltered.filter(isGameFinished),
    [sortedFavoriteFiltered]
  );
  const otherGames = useMemo(
    () =>
      sortedFavoriteFiltered.filter(
        (g) => !isGameLive(g) && !isGameUpcoming(g) && !isGameFinished(g)
      ),
    [sortedFavoriteFiltered]
  );

  const effectiveFilter: ScoreboardStatusFilter =
    (statusFilter === "live" && liveGames.length === 0) ||
    (statusFilter === "upcoming" && upcomingGames.length === 0) ||
    (statusFilter === "final" && finalGames.length === 0)
      ? "all"
      : statusFilter;

  const updateDateParam = (nextDate: string | null) => {
    const params = new URLSearchParams(searchParams.toString());
    if (nextDate) {
      params.set("date", nextDate);
    } else {
      params.delete("date");
    }
    const query = params.toString();
    window.history.replaceState(null, "", query ? `/?${query}` : "/");
  };

  const handleSelectDate = (date: string) => {
    const nextDate =
      date === displayData?.currentDate && !selectedDate ? null : date;
    setStatusFilter("all");
    updateDateParam(nextDate);
  };

  const handleResetToToday = () => {
    setStatusFilter("all");
    updateDateParam(null);
  };

  if (!displayData && !error) {
    return <ScoreboardSkeleton />;
  }

  if (error && games.length === 0) {
    return (
      <div className="mx-auto w-full max-w-2xl px-3 sm:px-5">
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Unable to load scores</AlertTitle>
          <AlertDescription>
            Could not load NHL scores for {selectedDate ?? "today"}.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const sections = [
    { id: "live", label: "Live now", isLive: true, items: liveGames },
    { id: "upcoming", label: "Upcoming", isLive: false, items: upcomingGames },
    { id: "final", label: "Final", isLive: false, items: finalGames },
    { id: "other", label: "Other", isLive: false, items: otherGames },
  ].filter((section) => section.items.length > 0);

  const visibleGames =
    effectiveFilter === "live"
      ? liveGames
      : effectiveFilter === "upcoming"
        ? upcomingGames
        : effectiveFilter === "final"
          ? finalGames
          : sortedFavoriteFiltered;

  const showGroupedSections =
    effectiveFilter === "all" && sections.length > 1;

  return (
    <div className="mx-auto w-full max-w-400 px-4 sm:px-6">
      <ScoreboardToolbar
        currentDate={displayData?.currentDate}
        prevDate={displayData?.prevDate}
        nextDate={displayData?.nextDate}
        gameWeek={displayData?.gameWeek ?? []}
        selectedDate={selectedDate}
        onSelectDate={handleSelectDate}
        onResetToToday={handleResetToToday}
        favoriteTeam={favoriteTeam}
        onlyFavorite={onlyFavorite}
        onToggleOnlyFavorite={() =>
          startTransition(() => setOnlyFavorite((prev) => !prev))
        }
        gameCount={sortedFavoriteFiltered.length}
        liveCount={liveGames.length}
        upcomingCount={upcomingGames.length}
        finalCount={finalGames.length}
        statusFilter={effectiveFilter}
        onStatusFilterChange={(next) =>
          startTransition(() => setStatusFilter(next))
        }
        allFinished={allFinished}
        isValidating={isValidating}
      />

      <div className="ot-layout">
        <div className="ot-main">
          {visibleGames.length > 0 && (
            <FeaturedGames
              key={`${displayData?.currentDate ?? selectedDate ?? "today"}-${effectiveFilter}-${onlyFavorite}`}
              games={visibleGames}
              favoriteTeam={favoriteTeam}
              onToggleFavorite={handleToggleFavorite}
              onOpenGame={handleOpenGame}
              onPreloadModal={handlePreloadModal}
              quickViewOpen={isModalOpen}
            />
          )}

          {visibleGames.length === 0 ? (
            <Empty className="border border-border bg-card">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <CalendarOff />
                </EmptyMedia>
                <EmptyTitle>No games scheduled</EmptyTitle>
                <EmptyDescription>
                  {onlyFavorite && favoriteTeam
                    ? `No ${favoriteTeam} games scheduled on ${
                        displayData?.currentDate ?? selectedDate ?? "this date"
                      }.`
                    : `No NHL games scheduled on ${
                        displayData?.currentDate ?? selectedDate ?? "this date"
                      }.`}
                </EmptyDescription>
                {(onlyFavorite || effectiveFilter !== "all" || selectedDate) && (
                  <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
                    {onlyFavorite && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          startTransition(() => setOnlyFavorite(false))
                        }
                      >
                        Show all teams
                      </Button>
                    )}
                    {effectiveFilter !== "all" && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          startTransition(() => setStatusFilter("all"))
                        }
                      >
                        Show all games
                      </Button>
                    )}
                    {selectedDate && (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={handleResetToToday}
                      >
                        Jump to today
                      </Button>
                    )}
                  </div>
                )}
              </EmptyHeader>
            </Empty>
          ) : showGroupedSections ? (
            <div className="space-y-6">
              {sections.map((section) => (
                <section key={section.id} className="space-y-3">
                  <div className="flex items-center gap-2">
                    {section.isLive && (
                      <span
                        aria-hidden="true"
                        className="size-2 rounded-full bg-live animate-pulse motion-reduce:animate-none"
                      />
                    )}
                    <h2 className="text-sm font-semibold tracking-tight text-foreground">
                      {section.label}
                    </h2>
                    <span className="text-xs font-medium tabular-nums text-muted-foreground">
                      ({section.items.length})
                    </span>
                  </div>
                  <GameGrid
                    games={section.items}
                    favoriteTeam={favoriteTeam}
                    onToggleFavorite={handleToggleFavorite}
                    onOpenGame={handleOpenGame}
                    onPreloadModal={handlePreloadModal}
                  />
                </section>
              ))}
            </div>
          ) : (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold tracking-tight text-foreground">
                  All Games
                </h2>
                <span className="text-xs font-medium tabular-nums text-muted-foreground">
                  {visibleGames.length}
                </span>
              </div>
              <GameGrid
                games={visibleGames}
                favoriteTeam={favoriteTeam}
                onToggleFavorite={handleToggleFavorite}
                onOpenGame={handleOpenGame}
                onPreloadModal={handlePreloadModal}
              />
            </section>
          )}

          {!selectedDate && (
            <div className="mt-6">
              <WatchlistTonightStrip />
            </div>
          )}
        </div>

        <div className="ot-rail">
          <PreGameWirePanel variant="rail" />
        </div>
      </div>

      {activeGame && (
        <GameDetailDialog
          gameId={activeGame.id}
          game={activeGame}
          open={isModalOpen}
          onOpenChange={(open) => {
            if (!open) handleCloseModal();
          }}
        />
      )}
    </div>
  );
}
