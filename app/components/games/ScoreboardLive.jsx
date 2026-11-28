"use client";

import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import ScoreboardHeader from "./ScoreboardHeader";
import GameInfo from "./GameInfo";

const DEFAULT_API_URL = "/api/scores";
const FAVORITE_TEAM_KEY = "nhl-favorite-team";

function getScoreApiUrl(date) {
  return date
    ? `/api/scores?date=${encodeURIComponent(date)}`
    : DEFAULT_API_URL;
}

function isGameFinished(game) {
  return game?.gameState === "OFF" || game?.gameState === "FINAL";
}

function isGameLive(game) {
  return game?.gameState === "LIVE" || game?.gameState === "CRIT";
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

const fetcher = async (url) => {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    throw new Error("Failed to fetch NHL scores");
  }
  return res.json();
};

export default function ScoreboardLive({ url = DEFAULT_API_URL }) {
  const [selectedDate, setSelectedDate] = useState(null);
  const [favoriteTeam, setFavoriteTeam] = useState(null);
  const [onlyFavorite, setOnlyFavorite] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem(FAVORITE_TEAM_KEY);
    if (saved) {
      setFavoriteTeam(saved);
    }
  }, []);

  const handleToggleFavorite = (abbrev) => {
    if (!abbrev) return;
    setFavoriteTeam((prev) => {
      const next = prev === abbrev ? null : abbrev;
      if (next) {
        window.localStorage.setItem(FAVORITE_TEAM_KEY, next);
      } else {
        window.localStorage.removeItem(FAVORITE_TEAM_KEY);
        setOnlyFavorite(false);
      }
      return next;
    });
  };

  const handleSelectFavorite = (abbrev) => {
    if (!abbrev) {
      handleClearFavorite();
      return;
    }
    const normalized = String(abbrev).trim().toUpperCase();
    setFavoriteTeam(normalized);
    window.localStorage.setItem(FAVORITE_TEAM_KEY, normalized);
  };

  const handleClearFavorite = () => {
    setFavoriteTeam(null);
    setOnlyFavorite(false);
    window.localStorage.removeItem(FAVORITE_TEAM_KEY);
  };

  const activeUrl = selectedDate ? getScoreApiUrl(selectedDate) : url;

  const { data, error, isValidating } = useSWR(activeUrl, fetcher, {
    refreshInterval: (latestData) => {
      const games = latestData?.games ?? [];
      if (areAllGamesFinished(games)) return 0;

      const hasLiveGame = games.some(isGameLive);
      return hasLiveGame ? 15000 : 60000;
    },
    revalidateOnFocus: true,
    revalidateIfStale: false,
  });

  const games = data?.games ?? [];
  const allFinished = areAllGamesFinished(games);

  const visibleGames = useMemo(() => {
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

  const liveCount = games.filter(isGameLive).length;

  const handleSelectDate = (date) => {
    setSelectedDate(date === data?.currentDate && !selectedDate ? null : date);
  };

  const handleResetToToday = () => {
    setSelectedDate(null);
  };

  if (error && games.length === 0) {
    return (
      <div className="w-full px-3 sm:px-5 text-sm text-danger">
        Unable to load scores for {selectedDate ?? "today"}.
      </div>
    );
  }

  return (
    <div className="w-full px-3 sm:px-5">
      <ScoreboardHeader
        currentDate={data?.currentDate}
        prevDate={data?.prevDate}
        nextDate={data?.nextDate}
        gameWeek={data?.gameWeek ?? []}
        selectedDate={selectedDate}
        onSelectDate={handleSelectDate}
        onResetToToday={handleResetToToday}
        favoriteTeam={favoriteTeam}
        onSelectFavorite={handleSelectFavorite}
        onlyFavorite={onlyFavorite}
        onToggleOnlyFavorite={() => setOnlyFavorite((prev) => !prev)}
        onClearFavorite={handleClearFavorite}
        gameCount={visibleGames.length}
        liveCount={liveCount}
        allFinished={allFinished}
        isValidating={isValidating}
      />

      {visibleGames.length === 0 ? (
        <div className="rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white/95 dark:bg-neutral-900/95 p-6 text-center text-sm text-neutral-500 dark:text-neutral-400">
          {onlyFavorite && favoriteTeam
            ? `No ${favoriteTeam} games scheduled on ${
                data?.currentDate ?? selectedDate
              }.`
            : `No NHL games scheduled on ${data?.currentDate ?? selectedDate}.`}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 items-start">
          {visibleGames.map((game) => (
            <GameInfo
              key={game.id}
              gameInfo={game}
              favoriteTeam={favoriteTeam}
              onToggleFavorite={handleToggleFavorite}
            />
          ))}
        </div>
      )}
    </div>
  );
}
