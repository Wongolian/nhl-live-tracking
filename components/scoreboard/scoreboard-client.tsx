"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import useSWR from "swr";
import { CLOSE_QUICK_VIEW_EVENT } from "@/components/layout/quick-view-event";
import { PreGameWirePanel } from "@/components/news/pregame-wire-panel";
import { WatchlistTonightStrip } from "@/components/watchlist/watchlist-tonight-strip";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DATE_REGEX, scoresKey } from "@/lib/cacheKeys";
import { setStoredFavoriteTeam, useFavoriteTeam } from "@/lib/favorites";
import { jsonFetcher } from "@/lib/fetcher";
import {
  areAllGamesFinished,
  isGameLive,
  isGameFinished,
  isGameUpcoming,
} from "@/lib/gameStatus";
import type { NhlScoreboardResponse } from "@/lib/nhl";
import { orderGames } from "@/lib/slate";
import { GameCard } from "./game-card";
import { ScoreboardToolbar, type Filter } from "./scoreboard-toolbar";

const QuickView = dynamic(
  () =>
    import("@/components/game/game-detail-dialog").then(
      (m) => m.GameDetailDialog,
    ),
  { ssr: false },
);

export function ScoreboardClient() {
  const params = useSearchParams();
  const raw = params.get("date");
  const focus = Number(params.get("game"));
  const compact = params.get("view") === "compact";
  const filterKey = params.get("filter");
  const filter: Filter =
    filterKey === "live" ||
    filterKey === "upcoming" ||
    filterKey === "final" ||
    filterKey === "favorite"
      ? filterKey
      : "all";
  function change(key: string, value?: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    window.history.replaceState(null, "", next.size ? "/?" + next : "/");
  }
  function filterBy(value: Filter) {
    change("filter", value === "all" ? undefined : value);
  }
  const date = raw && DATE_REGEX.test(raw) ? raw : null;
  const team = useFavoriteTeam();

  const [selected, select] = useState<number | null>(null);
  const { data, error, mutate, isValidating } = useSWR<NhlScoreboardResponse>(
    scoresKey(date),
    jsonFetcher,
    {
      refreshInterval: (response) => {
        const games = response?.games ?? [];
        if (date && areAllGamesFinished(games)) return 0;
        return games.some(isGameLive) ? 15000 : 60000;
      },
      revalidateIfStale: false,
      dedupingInterval: 5000,
    },
  );

  useEffect(() => {
    function reset() {
      select(null);
    }
    window.addEventListener("popstate", reset);
    window.addEventListener(CLOSE_QUICK_VIEW_EVENT, reset);
    return () => {
      window.removeEventListener("popstate", reset);
      window.removeEventListener(CLOSE_QUICK_VIEW_EVENT, reset);
    };
  }, []);

  function navigate(day: string | null) {
    select(null);
    window.history.pushState(
      null,
      "",
      (day ? "/?date=" + day : "/") +
        (compact ? (day ? "&" : "?") + "view=compact" : ""),
    );
  }

  const games = data?.games ?? [];
  const groups = {
    all: games,
    live: games.filter(isGameLive),
    upcoming: games.filter(isGameUpcoming),
    final: games.filter(isGameFinished),
    favorite: games.filter(
      (g) => g.homeTeam.abbrev === team || g.awayTeam.abbrev === team,
    ),
  };
  const current = filter === "favorite" && !team ? "all" : filter;
  const visible = orderGames(groups[current], team);
  const index = Math.max(
    0,
    visible.findIndex((g) => g.id === focus),
  );
  const featured = visible[index];
  const follow = (code: string) =>
    setStoredFavoriteTeam(team === code ? null : code);
  const schedule = compact
    ? visible
    : visible.filter((g) => g.id !== featured?.id);
  const active = games.find((game) => game.id === selected);

  return (
    <>
      <ScoreboardToolbar
        data={data}
        date={date}
        navigate={navigate}
        team={team}
        groups={groups}
        filter={current}
        filterBy={filterBy}
        compact={compact}
        toggle={() => change("view", compact ? undefined : "compact")}
        busy={isValidating}
        refresh={() => void mutate()}
      />
      <div className="wrap ot-layout">
        <div className="ot-games">
          {!date && <WatchlistTonightStrip />}
          {error && (
            <div role="alert" className="flex items-center gap-3 py-5">
              {data ? "Scores may be out of date." : "Scores are unavailable."}
              <Button variant="outline" onClick={() => void mutate()}>
                Retry
              </Button>
            </div>
          )}
          {!data && !error && (
            <div className="matches" aria-busy="true">
              {[1, 2, 3, 4].map((id) => (
                <Skeleton key={id} className="h-60" />
              ))}
            </div>
          )}
          {data && !visible.length && (
            <div className="flex flex-col items-center gap-4 rounded-xl border bg-card py-12">
              <h2>
                {current === "all" ? "No games scheduled" : "No matching games"}
              </h2>
              {current !== "all" ? (
                <Button onClick={() => filterBy("all")}>Show all games</Button>
              ) : date ? (
                <Button onClick={() => navigate(null)}>Today</Button>
              ) : (
                data.nextDate && (
                  <Button onClick={() => navigate(data.nextDate!)}>
                    Next date
                  </Button>
                )
              )}
            </div>
          )}
          {featured && !compact && (
            <GameCard
              feature={{
                index,
                count: visible.length,
                move: (by) =>
                  change(
                    "game",
                    String(
                      visible[(index + by + visible.length) % visible.length]
                        .id,
                    ),
                  ),
              }}
              game={featured}
              favorite={team}
              follow={follow}
              open={() => select(featured.id)}
            />
          )}
          {schedule.length > 0 && (
            <h2 className="ot-caption">
              {compact ? "Schedule" : "Other games"}{" "}
              <span>{schedule.length}</span>
            </h2>
          )}
          <div
            className={compact ? "ot-list dense" : "ot-list"}
            data-count={visible.length}
          >
            {schedule.map((game) => (
              <GameCard
                key={game.id}
                game={game}
                favorite={team}
                open={() => select(game.id)}
                follow={follow}
              />
            ))}
          </div>
        </div>
        <PreGameWirePanel />
        {active && (
          <QuickView
            gameId={active.id}
            game={active}
            open
            onOpenChange={(open) => {
              if (!open) select(null);
            }}
          />
        )}
      </div>
    </>
  );
}
