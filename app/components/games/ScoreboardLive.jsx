"use client";

import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { Alert, Card } from "@heroui/react";
import useSWR from "swr";
import { DATE_REGEX, scoresKey } from "../../lib/cacheKeys";
import { jsonFetcher } from "../../lib/fetcher";
import ScoreboardHeader from "./ScoreboardHeader";
import GameInfo from "./GameInfo";

const loadGameDetailModal = () => import("./GameDetailModal");
const GameDetailModal = dynamic(loadGameDetailModal, { ssr: false });

const FAVORITE_TEAM_KEY = "nhl-favorite-team";
const FAVORITE_CHANGE_EVENT = "nhl-favorite-team-change";

function getFavoriteSnapshot() {
  try {
    return window.localStorage.getItem(FAVORITE_TEAM_KEY) || null;
  } catch {
    return null;
  }
}

function getFavoriteServerSnapshot() {
  return null;
}

function subscribeFavorite(callback) {
  window.addEventListener("storage", callback);
  window.addEventListener(FAVORITE_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(FAVORITE_CHANGE_EVENT, callback);
  };
}

function setStoredFavorite(value) {
  try {
    if (value) {
      window.localStorage.setItem(FAVORITE_TEAM_KEY, value);
    } else {
      window.localStorage.removeItem(FAVORITE_TEAM_KEY);
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
  window.dispatchEvent(new Event(FAVORITE_CHANGE_EVENT));
}

function isGameFinished(game) {
  return game?.gameState === "OFF" || game?.gameState === "FINAL";
}

function isGameLive(game) {
  return game?.gameState === "LIVE" || game?.gameState === "CRIT";
}

function isGameUpcoming(game) {
  return game?.gameState === "PRE" || game?.gameState === "FUT";
}

function areAllGamesFinished(games = []) {
  return games.length > 0 && games.every(isGameFinished);
}

function getGameSortPriority(gameState) {
  if (gameState === "LIVE" || gameState === "CRIT") return 0;
  if (gameState === "PRE" || gameState === "FUT") return 1;
  if (gameState === "OFF" || gameState === "FINAL") return 2;
  return 3;
}

function hasFavoriteTeam(game, favoriteTeam) {
  if (!favoriteTeam) return false;
  return (
    game?.awayTeam?.abbrev === favoriteTeam ||
    game?.homeTeam?.abbrev === favoriteTeam
  );
}

function GameGrid({
  games,
  favoriteTeam,
  onToggleFavorite,
  onOpenGame,
  onPreloadModal,
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 items-stretch">
      {games.map((game) => (
        <GameInfo
          key={game.id}
          gameInfo={game}
          favoriteTeam={favoriteTeam}
          onToggleFavorite={onToggleFavorite}
          onOpenGame={onOpenGame}
          onPreloadModal={onPreloadModal}
        />
      ))}
    </div>
  );
}

export default function ScoreboardLive() {
  const searchParams = useSearchParams();
  const [onlyFavorite, setOnlyFavorite] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [activeGameSnapshot, setActiveGameSnapshot] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const rawDateParam = searchParams.get("date");
  const selectedDate =
    rawDateParam && DATE_REGEX.test(rawDateParam) ? rawDateParam : null;

  const favoriteTeam = useSyncExternalStore(
    subscribeFavorite,
    getFavoriteSnapshot,
    getFavoriteServerSnapshot
  );

  const handleToggleFavorite = (abbrev) => {
    if (!abbrev) return;
    const next = favoriteTeam === abbrev ? null : abbrev;
    setStoredFavorite(next);
    if (!next) {
      setOnlyFavorite(false);
    }
  };

  const handleSelectFavorite = (abbrev) => {
    if (!abbrev) {
      handleClearFavorite();
      return;
    }
    const normalized = String(abbrev).trim().toUpperCase();
    setStoredFavorite(normalized);
  };

  const handleClearFavorite = () => {
    setStoredFavorite(null);
    setOnlyFavorite(false);
  };

  const activeUrl = scoresKey(selectedDate);

  const { data, error, isValidating } = useSWR(activeUrl, jsonFetcher, {
    refreshInterval: (latestData) => {
      const latestGames = latestData?.games ?? [];
      if (areAllGamesFinished(latestGames)) return 0;

      const hasLiveGame = latestGames.some(isGameLive);
      return hasLiveGame ? 15000 : 60000;
    },
    revalidateOnFocus: true,
    revalidateIfStale: false,
    dedupingInterval: 5000,
  });

  // Preserve the previous slate only while a newly selected uncached date is
  // in flight, without overriding fresh SWRConfig fallback data (which SWR's
  // built-in keepPreviousData does when cachedData is undefined).
  const [previousData, setPreviousData] = useState(data);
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

  const handleOpenGame = useCallback((game) => {
    setActiveGameSnapshot(game);
    setIsModalOpen(true);
  }, []);

  const handleCloseModal = useCallback(() => {
    setIsModalOpen(false);
  }, []);

  const handlePreloadModal = useCallback(() => {
    loadGameDetailModal();
  }, []);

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

      return (a.id ?? 0) - (b.id ?? 0);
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

  // If the active status tab has 0 games (e.g. after switching dates), fall back to "all"
  const effectiveFilter =
    (statusFilter === "live" && liveGames.length === 0) ||
    (statusFilter === "upcoming" && upcomingGames.length === 0) ||
    (statusFilter === "final" && finalGames.length === 0)
      ? "all"
      : statusFilter;

  const updateDateParam = (nextDate) => {
    const params = new URLSearchParams(searchParams.toString());
    if (nextDate) {
      params.set("date", nextDate);
    } else {
      params.delete("date");
    }
    const query = params.toString();
    window.history.replaceState(null, "", query ? `/?${query}` : "/");
  };

  const handleSelectDate = (date) => {
    const nextDate =
      date === displayData?.currentDate && !selectedDate ? null : date;
    setStatusFilter("all");
    updateDateParam(nextDate);
  };

  const handleResetToToday = () => {
    setStatusFilter("all");
    updateDateParam(null);
  };

  if (error && games.length === 0) {
    return (
      <div className="mx-auto w-full max-w-2xl px-3 sm:px-5">
        <Alert status="danger">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Unable to load scores</Alert.Title>
            <Alert.Description>
              Could not load NHL scores for {selectedDate ?? "today"}.
            </Alert.Description>
          </Alert.Content>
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
    <div className="mx-auto w-full max-w-7xl px-3 sm:px-5 lg:px-6">
      <ScoreboardHeader
        currentDate={displayData?.currentDate}
        prevDate={displayData?.prevDate}
        nextDate={displayData?.nextDate}
        gameWeek={displayData?.gameWeek ?? []}
        selectedDate={selectedDate}
        onSelectDate={handleSelectDate}
        onResetToToday={handleResetToToday}
        favoriteTeam={favoriteTeam}
        onSelectFavorite={handleSelectFavorite}
        onlyFavorite={onlyFavorite}
        onToggleOnlyFavorite={() => setOnlyFavorite((prev) => !prev)}
        onClearFavorite={handleClearFavorite}
        gameCount={sortedFavoriteFiltered.length}
        liveCount={liveGames.length}
        upcomingCount={upcomingGames.length}
        finalCount={finalGames.length}
        statusFilter={effectiveFilter}
        onStatusFilterChange={setStatusFilter}
        allFinished={allFinished}
        isValidating={isValidating}
      />

      {visibleGames.length === 0 ? (
        <Card className="items-center py-8 text-center">
          <Card.Content>
            <p className="text-sm text-muted">
              {onlyFavorite && favoriteTeam
                ? `No ${favoriteTeam} games scheduled on ${
                    displayData?.currentDate ?? selectedDate
                  }.`
                : `No NHL games scheduled on ${displayData?.currentDate ?? selectedDate}.`}
            </p>
          </Card.Content>
        </Card>
      ) : showGroupedSections ? (
        <div className="space-y-6">
          {sections.map((section) => (
            <section key={section.id} className="space-y-2.5">
              <div className="flex items-center gap-2">
                {section.isLive && (
                  <span
                    aria-hidden="true"
                    className="size-2 rounded-full bg-danger animate-pulse motion-reduce:animate-none"
                  />
                )}
                <h2 className="text-sm font-semibold text-foreground">
                  {section.label}
                </h2>
                <span className="text-xs tabular-nums text-muted">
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
        <GameGrid
          games={visibleGames}
          favoriteTeam={favoriteTeam}
          onToggleFavorite={handleToggleFavorite}
          onOpenGame={handleOpenGame}
          onPreloadModal={handlePreloadModal}
        />
      )}

      {activeGame && (
        <GameDetailModal
          gameId={activeGame.id}
          gameInfo={activeGame}
          isOpen={isModalOpen}
          onClose={handleCloseModal}
        />
      )}
    </div>
  );
}
