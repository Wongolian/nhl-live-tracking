"use client";
import { MatchSkeleton } from "@/components/ui/loading-skeletons";
import { LayoutGrid, ScanEye, UsersRound } from "lucide-react";
import { jersey } from "@/lib/jersey";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Settings,
  Star,
  Maximize,
  Minimize,
} from "lucide-react";
import useSWR, { useSWRConfig } from "swr";
import type { WidgetSyncPayload } from "@/app/api/widget/sync/route";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { DATE_REGEX, scoresKey } from "@/lib/cacheKeys";
import { useFavoriteTeam } from "@/lib/favorites";
import { jsonFetcher } from "@/lib/fetcher";
import {
  getBroadcastSummary,
  getFinalGameFooter,
  getLatestGoalSummary,
  getTeamSituationTag,
  formatSlateHeading,
} from "@/lib/game-helpers";
import {
  getGameStatusLabel,
  isGameLive,
  isGameUpcoming,
  isGameFinished,
} from "@/lib/gameStatus";
import { useGoalAlertsConfig } from "@/lib/goal-alerts";
import type { NhlScoreboardGame, NhlScoreboardResponse } from "@/lib/nhl";
import { orderGames } from "@/lib/slate";
import { getTeamByAbbrev, getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import {
  getWidgetSyncUrl,
  sanitizeSyncKey,
  useWidgetSyncKey,
} from "@/lib/widget-sync";
import { pageSize, pageWindow } from "@/lib/widget-layout";

const Spotlight = dynamic(
  () => import("./widget-spotlight-view").then((m) => m.WidgetSpotlightView),
  { ssr: false },
);
const Fantasy = dynamic(() =>
  import("./widget-fantasy-view").then((m) => m.WidgetFantasyView),
);
const Preferences = dynamic(() =>
  import("./widget-settings-dialog").then((m) => m.WidgetSettingsDialog),
);
const QuickView = dynamic(() =>
  import("@/components/game/game-detail-dialog").then(
    (m) => m.GameDetailDialog,
  ),
);

function Grid({
  games,
  compact,
  favorite,
  open,
}: {
  games: NhlScoreboardGame[];
  compact: boolean;
  favorite: string | null;
  open: (id: number) => void;
}) {
  const area = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [size, resize] = useState({ width: 1200, height: 360 });
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      resize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      }),
    );
    observer.observe(area.current!);
    return () => observer.disconnect();
  }, []);
  const { columns, capacity } = pageSize(size.width, size.height, compact);
  const { page, pages, start, end } = pageWindow(games.length, capacity, index);
  const shown = games.slice(start, end);
  const wide = Math.min(
    columns,
    Math.max(
      1,
      Math.ceil(shown.length / Math.ceil(shown.length / columns)) || 1,
    ),
  );
  const swipe = useRef(0);
  return (
    <div
      className="matrix"
      ref={area}
      onTouchStart={(e) => (swipe.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - swipe.current;
        if (Math.abs(dx) > 55)
          setIndex(Math.min(pages - 1, Math.max(0, page - Math.sign(dx))));
      }}
    >
      <div
        className="tiles"
        style={{ gridTemplateColumns: "repeat(" + wide + ",minmax(0,1fr))" }}
      >
        {shown.map((g) => {
          const future = isGameUpcoming(g);
          const live = isGameLive(g);
          return (
            <button
              key={g.id}
              className="tile"
              onClick={() => open(g.id)}
              data-live={live}
            >
              <span className="tile-top">
                <b>
                  {live
                    ? "● LIVE"
                    : future
                      ? "PUCK DROP"
                      : (getGameStatusLabel(g) ?? g.gameState)}
                </b>
                {future ? (
                  <LocalDateTime
                    iso={g.startTimeUTC}
                    options={{ hour: "numeric", minute: "2-digit" }}
                    fallback="TBD"
                  />
                ) : live ? (
                  getGameStatusLabel(g)
                ) : (
                  g.venue?.default
                )}
              </span>
              {[g.awayTeam, g.homeTeam].map((team, i) => {
                const club = getTeamByAbbrev(team.abbrev);
                return (
                  <span
                    className="unit"
                    style={jersey(team.abbrev)}
                    key={team.abbrev}
                  >
                    <Image
                      unoptimized
                      src={getTeamLogoUrl(team.abbrev, "dark")}
                      alt=""
                      width={62}
                      height={62}
                    />
                    <strong>
                      {compact
                        ? team.abbrev
                        : (club?.commonName ?? team.abbrev)}
                    </strong>
                    {favorite === team.abbrev && (
                      <Star size={14} fill="currentColor" />
                    )}
                    <em>
                      {getTeamSituationTag(g.situation, i ? "home" : "away")}
                    </em>
                    <small>
                      {future
                        ? team.record
                        : team.sog != null
                          ? team.sog + " SOG"
                          : ""}
                    </small>
                    {!future && <b>{team.score ?? 0}</b>}
                  </span>
                );
              })}
              {!compact && (
                <span className="tile-note">
                  {future
                    ? getBroadcastSummary(g.tvBroadcasts) || g.venue?.default
                    : live
                      ? getLatestGoalSummary(g.goals) || g.venue?.default
                      : getFinalGameFooter(g)}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {pages > 1 && (
        <div className="pager">
          <button
            aria-label="Previous games"
            disabled={!page}
            onClick={() => setIndex(page - 1)}
          >
            <ChevronLeft />
          </button>
          <span aria-live="polite">
            {page + 1} / {pages}
          </span>
          <button
            aria-label="Next games"
            disabled={page === pages - 1}
            onClick={() => setIndex(page + 1)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
    </div>
  );
}

export function IcueWidgetClient() {
  const params = useSearchParams();
  const mode = params.get("mode");
  const { mutate: revalidate } = useSWRConfig();
  const fantasy = mode === "fantasy";
  const view = fantasy
    ? "fantasy"
    : mode === "spotlight"
      ? "spotlight"
      : "grid";
  const raw = params.get("date");
  const date = !fantasy && raw && DATE_REGEX.test(raw) ? raw : null;
  const compact = params.get("density") === "compact";
  const filter = params.get("filter") ?? "all";
  const local = useFavoriteTeam();
  const key = useWidgetSyncKey();
  const override = sanitizeSyncKey(params.get("sync"));
  const pair = override ?? key;
  const config = useGoalAlertsConfig();
  const dark = useIsDarkTheme();
  const [settings, configure] = useState(false);
  const [selected, select] = useState<number | null>(null);
  const [full, setFull] = useState(false);
  const [updated, setUpdated] = useState<number | null>(null);
  useEffect(() => {
    const update = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  const {
    data: synced,
    isLoading: syncing,
    error: syncError,
  } = useSWR<WidgetSyncPayload>(
    pair ? getWidgetSyncUrl(pair) : null,
    jsonFetcher,
    { refreshInterval: fantasy ? 30000 : 60000 },
  );
  const code = params.get("team")?.toUpperCase();
  const favorite =
    getTeamByAbbrev(code ?? "")?.abbrev ??
    local ??
    synced?.favoriteTeam ??
    null;
  const { data, error, mutate, isValidating } = useSWR<NhlScoreboardResponse>(
    fantasy ? null : scoresKey(date),
    jsonFetcher,
    {
      dedupingInterval: 5000,
      onSuccess: () => setUpdated(Date.now()),
      refreshInterval: (latest) =>
        date && latest?.games.length && latest.games.every(isGameFinished)
          ? 0
          : latest?.games.some(isGameLive)
            ? 15000
            : 60000,
    },
  );
  const all = data?.games ?? [];
  const games = orderGames(
    all.filter((g) =>
      filter === "live"
        ? isGameLive(g)
        : filter === "final"
          ? isGameFinished(g)
          : filter === "upcoming"
            ? isGameUpcoming(g)
            : true,
    ),
    favorite,
  );
  const active = all.find((g) => g.id === selected);
  function update(name: string, value: string | null) {
    const query = new URLSearchParams(params);
    if (value) query.set(name, value);
    else query.delete(name);
    window.history.replaceState(
      null,
      "",
      query.size ? "/widget?" + query : "/widget",
    );
  }
  const day = data?.currentDate ?? date;
  return (
    <>
      <header
        className="deck"
        style={jersey(favorite)}
        data-following={!!favorite}
      >
        <strong>Overtime</strong>
        <nav aria-label="Widget mode">
          {["grid", "spotlight", "fantasy"].map((name) => (
            <button
              key={name}
              aria-pressed={view === name}
              onClick={() => update("mode", name)}
            >
              {name === "grid" ? (
                <LayoutGrid />
              ) : name === "spotlight" ? (
                <ScanEye />
              ) : (
                <UsersRound />
              )}
              {name}
            </button>
          ))}
        </nav>
        {!fantasy && (
          <>
            <div className="wheel">
              <button
                aria-label="Previous date"
                disabled={!data?.prevDate}
                onClick={() => update("date", data!.prevDate!)}
              >
                <ChevronLeft />
              </button>
              <button
                title="Jump to today"
                onClick={() => update("date", null)}
              >
                {day ? formatSlateHeading(day) : "Today"}
              </button>
              <button
                aria-label="Next date"
                disabled={!data?.nextDate}
                onClick={() => update("date", data!.nextDate!)}
              >
                <ChevronRight />
              </button>
            </div>
            <select
              aria-label="Game filter"
              value={filter}
              onChange={(e) => update("filter", e.target.value)}
            >
              <option value="all">All games ({all.length})</option>
              <option value="live">
                Live ({all.filter(isGameLive).length})
              </option>
              <option value="upcoming">Upcoming</option>
              <option value="final">Final</option>
            </select>
          </>
        )}
        <span role="status">
          {error
            ? "Scores offline"
            : syncError
              ? "Pairing unavailable"
              : fantasy
                ? "Tonight"
                : updated
                  ? "Updated " + new Date(updated).toLocaleTimeString()
                  : isValidating
                    ? "Updating…"
                    : ""}
        </span>
        <button
          aria-label={fantasy ? "Refresh lineup" : "Refresh scores"}
          disabled={isValidating}
          onClick={() => {
            if (!fantasy) return void mutate();
            void revalidate(
              (key) =>
                typeof key === "string" &&
                (key.startsWith("/api/watchlist/tonight?") ||
                  key.startsWith("/api/widget/sync?")),
            );
          }}
        >
          <RefreshCw size={18} />
        </button>
        <button aria-label="Widget settings" onClick={() => configure(true)}>
          <Settings size={19} />
        </button>
        <button
          className="fullscreen"
          aria-label={full ? "Exit fullscreen" : "Enter fullscreen"}
          onClick={() => {
            if (full) void document.exitFullscreen();
            else
              void document.documentElement
                .requestFullscreen?.()
                .catch(() => configure(true));
          }}
        >
          {full ? <Minimize size={18} /> : <Maximize size={18} />}
        </button>
      </header>
      {fantasy ? (
        <Fantasy synced={synced} syncing={syncing} onSelectGameId={select} />
      ) : !data && !error ? (
        <MatchSkeleton label="Loading games" />
      ) : !games.length ? (
        <div className="idle">
          {error
            ? "Scores unavailable"
            : !all.length
                ? "No games scheduled"
                : "No matching games"}
          {error ? (
            <button onClick={() => void mutate()}>Retry</button>
          ) : filter !== "all" ? (
            <button onClick={() => update("filter", null)}>All games</button>
          ) : null}
        </div>
      ) : view === "spotlight" ? (
        <Spotlight
          games={games}
          favoriteTeam={favorite}
          onOpenFullModal={(game) => select(game.id)}
          paused={settings || !!selected}
        />
      ) : (
        <Grid
          key={(day ?? "") + filter}
          games={games}
          compact={compact}
          favorite={favorite}
          open={select}
        />
      )}
      {settings && (
        <Preferences
          open
          onOpenChange={configure}
          isDark={dark}
          effectiveFavoriteTeam={favorite}
          density={compact ? "compact" : "standard"}
          onDensityChange={(d) => update("density", d)}
          alertsConfig={config}
          urlSyncKey={override}
        />
      )}
      {selected && (
        <QuickView
          open
          gameId={selected}
          game={
            active ?? {
              id: selected,
              awayTeam: { abbrev: "AWAY" },
              homeTeam: { abbrev: "HOME" },
            }
          }
          onOpenChange={(v) => {
            if (!v) select(null);
          }}
        />
      )}
    </>
  );
}
