"use client";

import { startTransition, useEffect, useMemo, useRef, useState, ViewTransition } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Pause,
  Play,
  RefreshCw,
  Settings,
  Star,
  Trophy,
  Tv,
  WifiOff,
  X,
} from "lucide-react";
import useSWR from "swr";
import type { WidgetSyncPayload } from "@/app/api/widget/sync/route";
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
import { LocalDateTime } from "@/components/ui/local-date-time";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import { TeamLogoBadge } from "@/components/ui/team-logo-badge";
import {
  gameDetailsKey,
  playByPlayKey,
  scoresKey,
  TEAM_ABBREV_REGEX,
} from "@/lib/cacheKeys";
import { useFavoriteTeam } from "@/lib/favorites";
import { jsonFetcher } from "@/lib/fetcher";
import {
  getBroadcastSummary,
  getFinalGameFooter,
  getLatestGoalSummary,
  getTeamSituationTag,
} from "@/lib/game-helpers";
import {
  getGameSortPriority,
  getGameStatusLabel,
  isGameFinished,
  isGameLive,
  isGameUpcoming,
} from "@/lib/gameStatus";
import { useGoalAlertsConfig } from "@/lib/goal-alerts";
import { jersey } from "@/lib/jersey";
import type {
  NhlGameDetailsPayload,
  NhlPlayByPlayResponse,
  NhlScoreboardGame,
  NhlScoreboardResponse,
} from "@/lib/nhl";
import {
  getTeamByAbbrev,
  getTeamLogoUrl,
} from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";
import {
  getWidgetSyncUrl,
  sanitizeSyncKey,
  useWidgetSyncKey,
} from "@/lib/widget-sync";
import type { WidgetDensity } from "./widget-settings-dialog";

const WidgetSpotlightView = dynamic(
  () => import("./widget-spotlight-view").then((m) => m.WidgetSpotlightView),
  {
    ssr: false,
    loading: () => <Skeleton className="h-96 w-full rounded-xl" />,
  }
);

const WidgetFantasyView = dynamic(
  () => import("./widget-fantasy-view").then((m) => m.WidgetFantasyView),
  {
    ssr: false,
    loading: () => <Skeleton className="h-96 w-full rounded-xl" />,
  }
);

const WidgetSettingsDialog = dynamic(
  () => import("./widget-settings-dialog").then((m) => m.WidgetSettingsDialog),
  { ssr: false }
);

const BoxscoreSheet = dynamic(
  () =>
    import("@/components/game/boxscore-sheet").then((m) => m.BoxscoreSheet),
  { ssr: false, loading: () => <Skeleton className="h-64 w-full rounded-xl" /> }
);

const GameArenaHero = dynamic(
  () =>
    import("@/components/game/game-arena-hero").then((m) => m.GameArenaHero),
  { ssr: false, loading: () => <Skeleton className="h-28 w-full rounded-xl" /> }
);

const RinkShotMap = dynamic(
  () =>
    import("@/components/game/rink-shot-map").then((m) => m.RinkShotMap),
  { ssr: false, loading: () => <Skeleton className="h-72 w-full rounded-xl" /> }
);

const MatchStatsCard = dynamic(
  () =>
    import("@/components/game/game-right-rail").then(
      (m) => m.MatchStatsCard
    ),
  { ssr: false }
);

const MatchupPreview = dynamic(
  () =>
    import("@/components/game/matchup-preview").then((m) => m.MatchupPreview),
  { ssr: false, loading: () => <Skeleton className="h-64 w-full rounded-xl" /> }
);

const PenaltiesSummary = dynamic(
  () =>
    import("@/components/game/penalties-summary").then(
      (m) => m.PenaltiesSummary
    ),
  { ssr: false }
);

const ScoringSummary = dynamic(
  () =>
    import("@/components/game/scoring-summary").then((m) => m.ScoringSummary),
  { ssr: false, loading: () => <Skeleton className="h-64 w-full rounded-xl" /> }
);

type WidgetFilter = "all" | "live" | "final";
type WidgetViewMode = "grid" | "spotlight" | "fantasy";

const START_TIME_OPTIONS: Intl.DateTimeFormatOptions = {
  hour: "numeric",
  minute: "2-digit",
};

function parseFilterParam(raw: string | null): WidgetFilter {
  if (raw === "live" || raw === "final") return raw;
  return "all";
}

function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const d = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + deltaDays)
  );
  return d.toISOString().slice(0, 10);
}

function formatHeartbeat(lastUpdatedAt: number | null, nowMs: number): string {
  if (!lastUpdatedAt || !nowMs) return "Live";
  const secs = Math.max(0, Math.round((nowMs - lastUpdatedAt) / 1000));
  if (secs < 5) return "Just now";
  if (secs < 60) return `${secs}s ago`;
  return `${Math.round(secs / 60)}m ago`;
}

function WidgetHeartbeat({ lastUpdatedAt }: { lastUpdatedAt: number | null }) {
  const [nowMs, setNowMs] = useState<number>(0);

  useEffect(() => {
    const initId = window.setTimeout(() => setNowMs(Date.now()), 0);
    const id = window.setInterval(() => setNowMs(Date.now()), 5_000);
    return () => {
      window.clearTimeout(initId);
      window.clearInterval(id);
    };
  }, []);

  if (lastUpdatedAt == null) return null;

  return (
    <span className="hidden items-center gap-1.5 text-xs font-medium text-muted-foreground tabular-nums md:inline-flex">
      <span className="size-1.5 rounded-full bg-emerald-500" />
      {formatHeartbeat(lastUpdatedAt, nowMs)}
    </span>
  );
}

export function IcueWidgetClient() {
  const searchParams = useSearchParams();
  const isDark = useIsDarkTheme();
  const storedFavorite = useFavoriteTeam();
  const storedSyncKey = useWidgetSyncKey();
  const alertsConfig = useGoalAlertsConfig();
  const [isOffline, setIsOffline] = useState(false);
  const [spotlightAutoCycle, setSpotlightAutoCycle] = useState(true);

  const [filter, setFilter] = useState<WidgetFilter>(() =>
    parseFilterParam(searchParams.get("filter"))
  );
  const [viewMode, setViewMode] = useState<WidgetViewMode>(() => {
    const m = searchParams.get("mode");
    if (m === "spotlight" || m === "fantasy") return m;
    return "grid";
  });

  const urlSyncKey = sanitizeSyncKey(searchParams.get("sync"));
  const effectiveSyncKey = urlSyncKey ?? storedSyncKey;

  const { data: syncedWidget, isLoading: syncingWidget } =
    useSWR<WidgetSyncPayload>(effectiveSyncKey ? getWidgetSyncUrl(effectiveSyncKey) : null, jsonFetcher, {
      refreshInterval: viewMode === "fantasy" ? 30000 : 60000,
      revalidateOnFocus: true,
    });

  const teamParam = searchParams.get("team")?.trim().toUpperCase() ?? "";
  const effectiveFavoriteTeam = TEAM_ABBREV_REGEX.test(teamParam)
    ? teamParam
    : (storedFavorite ?? syncedWidget?.favoriteTeam ?? null);

  const [density, setDensity] = useState<WidgetDensity>(() =>
    searchParams.get("density") === "compact" ? "compact" : "standard"
  );
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const [selectedGame, setSelectedGame] = useState<NhlScoreboardGame | null>(
    null
  );
  const [modalTab, setModalTab] = useState<"summary" | "shotmap" | "boxscore">(
    "summary"
  );
  const [modalScrolled, setModalScrolled] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [spotlightHeaderOpen, setSpotlightHeaderOpen] = useState(false);
  const topSwipeRef = useRef<{ y: number } | null>(null);

  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);

  // Track browser online/offline state for iCUE reconnect banner.
  useEffect(() => {
    const syncStatus = () => setIsOffline(!navigator.onLine);
    const initId = window.setTimeout(syncStatus, 0);
    window.addEventListener("online", syncStatus);
    window.addEventListener("offline", syncStatus);
    return () => {
      window.clearTimeout(initId);
      window.removeEventListener("online", syncStatus);
      window.removeEventListener("offline", syncStatus);
    };
  }, []);

  const { data, error, isLoading, isValidating, mutate } =
    useSWR<NhlScoreboardResponse>(scoresKey(selectedDate), jsonFetcher, {
      revalidateOnFocus: true,
      dedupingInterval: 5000,
      onSuccess: () => {
        setLastUpdatedAt(Date.now());
      },
      refreshInterval: (latest) => {
        const hasLive = (latest?.games ?? []).some((g) => isGameLive(g));
        return hasLive ? 15000 : 60000;
      },
    });

  const { data: selectedDetails, isLoading: detailsLoading } =
    useSWR<NhlGameDetailsPayload>(
      selectedGame ? gameDetailsKey(selectedGame.id) : null,
      jsonFetcher,
      {
        revalidateOnFocus: false,
        refreshInterval: selectedGame && isGameLive(selectedGame) ? 15000 : 0,
      }
    );

  const games = useMemo(() => data?.games ?? [], [data?.games]);
  const liveCount = useMemo(
    () => games.filter((g) => isGameLive(g)).length,
    [games]
  );

  const sortedGames = useMemo(() => {
    const filtered = games.filter((g) => {
      if (filter === "live") return isGameLive(g);
      if (filter === "final") return isGameFinished(g);
      return true;
    });

    return [...filtered].sort((a, b) => {
      const favA =
        Boolean(effectiveFavoriteTeam) &&
        (a.awayTeam.abbrev === effectiveFavoriteTeam ||
          a.homeTeam.abbrev === effectiveFavoriteTeam);
      const favB =
        Boolean(effectiveFavoriteTeam) &&
        (b.awayTeam.abbrev === effectiveFavoriteTeam ||
          b.homeTeam.abbrev === effectiveFavoriteTeam);
      if (favA && !favB) return -1;
      if (!favA && favB) return 1;
      return getGameSortPriority(a.gameState) - getGameSortPriority(b.gameState);
    });
  }, [games, filter, effectiveFavoriteTeam]);

  const activeDateStr = selectedDate ?? data?.currentDate ?? null;

  const detailSource = selectedDetails?.landing ?? selectedDetails?.boxscore;
  const detailAway =
    selectedDetails?.boxscore?.awayTeam ??
    selectedDetails?.landing?.awayTeam ??
    selectedGame?.awayTeam;
  const detailHome =
    selectedDetails?.boxscore?.homeTeam ??
    selectedDetails?.landing?.homeTeam ??
    selectedGame?.homeTeam;

  const awayBoxStats =
    selectedDetails?.boxscore?.playerByGameStats?.awayTeam ??
    selectedDetails?.landing?.playerByGameStats?.awayTeam;
  const homeBoxStats =
    selectedDetails?.boxscore?.playerByGameStats?.homeTeam ??
    selectedDetails?.landing?.playerByGameStats?.homeTeam;
  const hasBoxscorePlayers = Boolean(
    awayBoxStats?.forwards?.length ||
      awayBoxStats?.defense?.length ||
      homeBoxStats?.forwards?.length ||
      homeBoxStats?.defense?.length
  );

  const modalIsUpcoming = detailSource
    ? isGameUpcoming(detailSource)
    : selectedGame
      ? isGameUpcoming(selectedGame)
      : false;
  const { data: modalPlayByPlay, isLoading: pbpLoading } =
    useSWR<NhlPlayByPlayResponse>(
      selectedGame && !modalIsUpcoming && modalTab === "shotmap"
        ? playByPlayKey(selectedGame.id)
        : null,
      jsonFetcher,
      {
        revalidateOnFocus: false,
        refreshInterval: selectedGame && isGameLive(selectedGame) ? 15000 : 0,
      }
    );

  const modalSituation =
    selectedDetails?.landing?.situation ??
    selectedDetails?.boxscore?.situation ??
    selectedGame?.situation ??
    null;
  const modalAwayTag =
    detailSource && isGameLive(detailSource)
      ? getTeamSituationTag(modalSituation, "away")
      : null;
  const modalHomeTag =
    detailSource && isGameLive(detailSource)
      ? getTeamSituationTag(modalSituation, "home")
      : null;

  const detailVenue = detailSource?.venue?.default ?? "";
  const detailStatus = selectedGame ? getGameStatusLabel(selectedGame) : "";

  const openModalForGame = (game: NhlScoreboardGame) => {
    setModalTab("summary");
    setModalScrolled(false);
    setSelectedGame(game);
  };

  return (
    <div
      onTouchStart={(e) => {
        if (viewMode !== "spotlight" || spotlightHeaderOpen) return;
        const t = e.changedTouches[0];
        if (t && t.clientY <= 72) {
          topSwipeRef.current = { y: t.clientY };
        }
      }}
      onTouchEnd={(e) => {
        const start = topSwipeRef.current;
        topSwipeRef.current = null;
        if (!start || viewMode !== "spotlight") return;
        const t = e.changedTouches[0];
        if (t && t.clientY - start.y > 32) {
          setSpotlightHeaderOpen(true);
        }
      }}
      className={cn(
        "mx-auto flex min-h-screen w-full flex-col",
        viewMode === "spotlight"
          ? "max-w-none gap-1.5 px-1.5 py-1.5 lg:h-dvh lg:overflow-hidden"
          : "max-w-400 gap-3 px-3 pt-3 pb-4 sm:px-4"
      )}
    >
      {viewMode === "spotlight" && (
        <div className="relative flex h-3.5 shrink-0 items-center justify-center">
          <button
            type="button"
            aria-label="Show navigation bar"
            title="Swipe down or tap to show navigation"
            onClick={() => setSpotlightHeaderOpen(true)}
            className="flex h-3.5 w-24 cursor-pointer items-center justify-center rounded-full touch-manipulation transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span
              aria-hidden="true"
              className="h-1 w-10 rounded-full bg-muted-foreground/45"
            />
          </button>

          {!spotlightAutoCycle && liveCount > 1 && (
            <button
              type="button"
              onClick={() => setSpotlightAutoCycle(true)}
              className="absolute right-1 inline-flex cursor-pointer items-center gap-1 rounded-full border border-primary/40 bg-primary/15 px-2 py-0.5 text-[0.625rem] font-bold text-primary touch-manipulation transition-colors hover:bg-primary/25"
            >
              <Play className="size-2.5 fill-current" />
              <span>Pinned · Resume</span>
            </button>
          )}
        </div>
      )}

      {viewMode === "spotlight" && spotlightHeaderOpen && (
        <div
          aria-hidden="true"
          onClick={() => setSpotlightHeaderOpen(false)}
          className="fixed inset-0 z-30 bg-background/40 backdrop-blur-[1px]"
        />
      )}

      {/* Compact 44px Touch-Friendly Header Bar (overlay on Spotlight swipe-down) */}
      {(viewMode !== "spotlight" || spotlightHeaderOpen) && (
        <header
          className={cn(
            "flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-2.5 py-2",
            viewMode === "spotlight"
              ? "fixed inset-x-2 top-2 z-40 shadow-2xl animate-in fade-in slide-in-from-top-3 duration-200"
              : "sticky top-2 z-30 shadow-sm"
          )}
        >
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-lg font-extrabold tracking-tight text-foreground">
            NHL Live
          </span>

          {liveCount > 0 && (
            <Badge
              variant="live-solid"
              className="gap-1.5 px-2.5 py-0.5 text-xs font-bold"
            >
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-white animate-pulse"
              />
              {liveCount} Live
            </Badge>
          )}

          {/* Touch Date Stepper */}
          {activeDateStr && (
            <div className="inline-flex items-center gap-0.5 rounded-lg border border-border bg-muted/35 p-0.5">
              <Button
                type="button"
                variant="ghost"
                aria-label="Previous day"
                onClick={() =>
                  setSelectedDate(shiftIsoDate(activeDateStr, -1))
                }
                className="size-9 touch-manipulation p-0"
              >
                <ChevronLeft className="size-4" />
              </Button>
              <button
                type="button"
                onClick={() => setSelectedDate(null)}
                title="Jump to Today"
                className={cn(
                  "h-9 touch-manipulation rounded-md px-2.5 text-sm font-semibold tabular-nums transition-colors hover:bg-accent",
                  selectedDate ? "text-primary" : "text-foreground"
                )}
              >
                {activeDateStr}
              </button>
              <Button
                type="button"
                variant="ghost"
                aria-label="Next day"
                onClick={() => setSelectedDate(shiftIsoDate(activeDateStr, 1))}
                className="size-9 touch-manipulation p-0"
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
          )}

          {/* Live Heartbeat Indicator */}
          <WidgetHeartbeat lastUpdatedAt={lastUpdatedAt} />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Touch-friendly Filter Pills (Grid Mode) */}
          {viewMode === "grid" && (
            <SegmentedControl
              ariaLabel="Filter games by status"
              size="md"
              value={filter}
              onValueChange={(next) => startTransition(() => setFilter(next))}
              options={[
                { value: "all", label: "All" },
                { value: "live", label: "Live" },
                { value: "final", label: "Final" },
              ]}
            />
          )}

          {/* 3-Way Mode Switcher: Grid | Spotlight | Fantasy */}
          <SegmentedControl
            ariaLabel="Widget view mode"
            size="md"
            value={viewMode}
            onValueChange={(next) => {
              setSpotlightHeaderOpen(false);
              startTransition(() => setViewMode(next));
            }}
            options={[
              {
                value: "grid",
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <LayoutGrid className="size-4" />
                    <span>Grid</span>
                  </span>
                ),
              },
              {
                value: "spotlight",
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <Tv className="size-4" />
                    <span>Spotlight</span>
                  </span>
                ),
              },
              {
                value: "fantasy",
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <Trophy className="size-4" />
                    <span>Fantasy</span>
                  </span>
                ),
              },
            ]}
          />

          {viewMode === "spotlight" && (
            <Button
              type="button"
              variant={spotlightAutoCycle ? "secondary" : "outline"}
              aria-pressed={spotlightAutoCycle}
              onClick={() => setSpotlightAutoCycle((c) => !c)}
              className="h-11 gap-1.5 touch-manipulation px-3 text-xs font-bold"
            >
              {spotlightAutoCycle ? (
                <>
                  <Pause className="size-3.5" />
                  <span>Auto</span>
                </>
              ) : (
                <>
                  <Play className="size-3.5" />
                  <span>Paused</span>
                </>
              )}
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            aria-label="Refresh scores"
            onClick={() => void mutate()}
            className="size-11 touch-manipulation p-0"
          >
            <RefreshCw
              className={cn("size-4.5", isValidating && "animate-spin")}
            />
          </Button>

          {/* Unified Touch Settings Gear */}
          <Button
            type="button"
            variant="outline"
            aria-label="Widget settings"
            onClick={() => setSettingsOpen(true)}
            className="relative size-11 touch-manipulation p-0"
          >
            <Settings className="size-4.5" />
            {alertsConfig.enabled && (
              <span className="absolute top-2 right-2 size-2 rounded-full bg-primary" />
            )}
          </Button>
        </div>
      </header>
      )}

      {(isOffline || error) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-700 dark:text-amber-300">
          <div className="flex items-center gap-2 font-semibold">
            <WifiOff className="size-4 shrink-0" />
            <span>
              {isOffline
                ? "Offline — waiting for network connection…"
                : "Connection interrupted — retrying automatically…"}
            </span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void mutate()}
            className="h-8 touch-manipulation px-3 text-xs font-bold"
          >
            Retry
          </Button>
        </div>
      )}

      {/* Main Content: Fantasy Mode, Spotlight Mode, or Live Scoreboard Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-40 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <ViewTransition
          key={viewMode}
          enter="fade-in"
          exit="fade-out"
          default="none"
        >
          <div className="flex min-h-0 flex-1 flex-col">
            {viewMode === "fantasy" ? (
              <WidgetFantasyView
                syncKey={effectiveSyncKey}
                synced={syncedWidget}
                syncing={syncingWidget}
                onSelectGameId={(gameId) => {
                  const found = games.find((g) => g.id === gameId);
                  if (found) {
                    openModalForGame(found);
                  } else {
                    openModalForGame({
                      id: gameId,
                      awayTeam: { abbrev: "AWAY" },
                      homeTeam: { abbrev: "HOME" },
                    });
                  }
                }}
              />
            ) : viewMode === "spotlight" ? (
              <WidgetSpotlightView
                games={sortedGames}
                favoriteTeam={effectiveFavoriteTeam}
                autoCycle={spotlightAutoCycle}
                onAutoCycleChange={setSpotlightAutoCycle}
                onOpenFullModal={openModalForGame}
              />
            ) : sortedGames.length === 0 ? (
              <Card className="flex flex-1 flex-col items-center justify-center gap-3 p-10 text-center">
                <p className="text-sm text-muted-foreground">
                  No games match this filter right now.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {filter !== "all" && (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => setFilter("all")}
                      className="h-10 touch-manipulation px-4 font-bold"
                    >
                      Show all games
                    </Button>
                  )}
                  {selectedDate && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedDate(null)}
                      className="h-10 touch-manipulation px-4 font-bold"
                    >
                      Jump to today
                    </Button>
                  )}
                </div>
              </Card>
            ) : (
              <div
                className={cn(
                  "grid",
                  density === "compact"
                    ? "grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
                    : "grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
                )}
              >
                {sortedGames.map((game) => {
                  const { awayTeam, homeTeam } = game;
                  const live = isGameLive(game);
                  const upcoming = isGameUpcoming(game);
                  const finished = isGameFinished(game);
                  const isFavGame =
                    Boolean(effectiveFavoriteTeam) &&
                    (awayTeam.abbrev === effectiveFavoriteTeam ||
                      homeTeam.abbrev === effectiveFavoriteTeam);

                  const statusLabel = getGameStatusLabel(game);
                  const awayTag = live
                    ? getTeamSituationTag(game.situation, "away")
                    : null;
                  const homeTag = live
                    ? getTeamSituationTag(game.situation, "home")
                    : null;
                  const awayLeading =
                    (awayTeam.score ?? 0) > (homeTeam.score ?? 0);
                  const homeLeading =
                    (homeTeam.score ?? 0) > (awayTeam.score ?? 0);

                  const broadcastLabel = getBroadcastSummary(game.tvBroadcasts);
                  const footerText = upcoming
                    ? broadcastLabel || "Broadcast TBD"
                    : live
                      ? getLatestGoalSummary(game.goals) ||
                        broadcastLabel ||
                        "Live action"
                      : getFinalGameFooter(game) || "Final";

                  const isCompact = density === "compact";

                  const renderTeamContent = (
                    team: typeof awayTeam,
                    losing: boolean,
                    leading: boolean,
                    tag: string | null
                  ) => {
                    const commonName =
                      team.commonName?.default ??
                      getTeamByAbbrev(team.abbrev)?.commonName ??
                      team.abbrev;
                    const logoUrl =
                      getTeamLogoUrl(
                        team.abbrev,
                        isDark ? "dark" : "light"
                      ) || team.logo;

                    return (
                      <div
                        className={cn(
                          "relative z-10 flex items-center justify-between gap-2.5",
                          losing && (isDark ? "opacity-55" : "opacity-75")
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          {logoUrl ? (
                            <Image
                              unoptimized
                              src={logoUrl}
                              alt=""
                              width={isCompact ? 28 : 40}
                              height={isCompact ? 28 : 40}
                              className={cn(
                                "shrink-0 object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.3)]",
                                isCompact ? "size-7" : "size-10"
                              )}
                            />
                          ) : (
                            <TeamLogoBadge
                              abbrev={team.abbrev}
                              size={isCompact ? "sm" : "md"}
                            />
                          )}

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={cn(
                                  "truncate font-extrabold tracking-tight text-foreground",
                                  isCompact ? "text-sm" : "text-base"
                                )}
                              >
                                {isCompact ? team.abbrev : commonName}
                              </span>
                              {tag && (
                                <Badge
                                  variant="warning"
                                  className="px-1.5 py-0 text-[0.625rem] font-extrabold uppercase"
                                >
                                  {tag}
                                </Badge>
                              )}
                            </div>
                            {!isCompact && (
                              <div className="text-xs font-semibold text-foreground/75 tabular-nums">
                                {team.abbrev}
                                {!upcoming && team.sog != null
                                  ? ` • SOG ${team.sog}`
                                  : ""}
                              </div>
                            )}
                          </div>
                        </div>

                        {upcoming ? (
                          !isCompact && team.record ? (
                            <span className="shrink-0 text-sm font-bold tabular-nums text-foreground/75">
                              {team.record}
                            </span>
                          ) : (
                            <span className="shrink-0 text-base font-bold tabular-nums text-foreground/50">
                              –
                            </span>
                          )
                        ) : (
                          <span
                            className={cn(
                              "shrink-0 font-black tracking-tight tabular-nums",
                              leading
                                ? "text-foreground"
                                : "text-foreground/80",
                              isCompact ? "text-xl" : "text-3xl"
                            )}
                          >
                            {team.score ?? 0}
                          </span>
                        )}
                      </div>
                    );
                  };

                  return (
                    <ViewTransition key={game.id}>
                      <button
                        type="button"
                        onClick={() => openModalForGame(game)}
                        className={cn(
                          "group flex w-full touch-manipulation flex-col overflow-hidden rounded-2xl border bg-card text-left shadow-xs transition-all active:scale-[0.985] hover:border-primary/50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                          isCompact ? "min-h-24" : "min-h-40",
                          isFavGame
                            ? "border-amber-400/70 ring-1 ring-amber-400/40"
                            : "border-border"
                        )}
                      >
                        {/* Top Half: Away Club Wash + Integrated Status Row */}
                        <div
                          style={jersey(awayTeam.abbrev)}
                          className={cn(
                            "wg-half flex flex-1 flex-col justify-between",
                            isCompact
                              ? "gap-1.5 px-2.5 pt-2 pb-2"
                              : "gap-2 px-3.5 pt-2.5 pb-2.5"
                          )}
                        >
                          <div className="relative z-10 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              {isFavGame && (
                                <Star
                                  aria-hidden="true"
                                  className="size-3.5 shrink-0 fill-amber-400 text-amber-500"
                                />
                              )}
                              {live ? (
                                <Badge
                                  variant="live-solid"
                                  className={cn(
                                    "gap-1.5 px-2 py-0.5 font-bold",
                                    isCompact ? "text-[0.6875rem]" : "text-xs"
                                  )}
                                >
                                  <span
                                    aria-hidden="true"
                                    className="size-1.5 rounded-full bg-white animate-pulse"
                                  />
                                  {statusLabel}
                                </Badge>
                              ) : upcoming && game.startTimeUTC ? (
                                <Badge
                                  variant="outline"
                                  className={cn(
                                    "px-2 py-0.5 font-semibold tabular-nums",
                                    isCompact ? "text-[0.6875rem]" : "text-xs"
                                  )}
                                >
                                  <LocalDateTime
                                    iso={game.startTimeUTC}
                                    options={START_TIME_OPTIONS}
                                    fallback={statusLabel ?? undefined}
                                  />
                                </Badge>
                              ) : (
                                <Badge
                                  variant="secondary"
                                  className={cn(
                                    "px-2 py-0.5 font-semibold",
                                    isCompact ? "text-[0.6875rem]" : "text-xs"
                                  )}
                                >
                                  {statusLabel}
                                </Badge>
                              )}
                            </div>
                          </div>

                          {renderTeamContent(
                            awayTeam,
                            finished && homeLeading,
                            !upcoming && awayLeading,
                            awayTag
                          )}
                        </div>

                        {/* Bottom Half: Home Club Wash + Integrated Footer Line */}
                        <div
                          style={jersey(homeTeam.abbrev)}
                          className={cn(
                            "wg-half flex flex-1 flex-col border-t border-border/45 dark:border-white/10",
                            isCompact
                              ? "justify-center px-2.5 py-2"
                              : "justify-between px-3.5 pt-2.5 pb-2"
                          )}
                        >
                          {renderTeamContent(
                            homeTeam,
                            finished && awayLeading,
                            !upcoming && homeLeading,
                            homeTag
                          )}

                          {!isCompact && (
                            <div className="relative z-10 mt-2 truncate border-t border-border/35 pt-1.5 text-xs font-medium text-foreground/70 dark:border-white/8">
                              {footerText}
                            </div>
                          )}
                        </div>
                      </button>
                    </ViewTransition>
                  );
                })}
              </div>
            )}
          </div>
        </ViewTransition>
      )}

      {/* Unified Touch Settings Hub & 32-Team Picker Dialogs */}
      {settingsOpen && (
        <WidgetSettingsDialog
          open={settingsOpen}
          onOpenChange={setSettingsOpen}
          isDark={isDark}
          effectiveFavoriteTeam={effectiveFavoriteTeam}
          density={density}
          onDensityChange={setDensity}
          alertsConfig={alertsConfig}
          urlSyncKey={urlSyncKey}
        />
      )}

      {/* Touch-Friendly Broadcast In-Widget Game Quick-View Dialog */}
      <Dialog
        open={selectedGame != null}
        onOpenChange={(open) => {
          if (!open) setSelectedGame(null);
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="flex max-h-[92vh] w-[95vw] max-w-6xl flex-col gap-0 overflow-hidden p-0"
        >
          <DialogHeader className="sr-only">
            <DialogTitle>
              {detailAway?.abbrev} @ {detailHome?.abbrev}
            </DialogTitle>
            <DialogDescription>
              Live Broadcast Game Summary
            </DialogDescription>
          </DialogHeader>

          {/* Sticky Compact Top Bar (switches to Mini Score Bug on scroll) */}
          <div className="shrink-0 border-b border-border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
              {modalScrolled && detailAway && detailHome ? (
                <div className="flex min-w-0 items-center gap-2 text-xs">
                  <Image
                    unoptimized
                    src={getTeamLogoUrl(
                      detailAway.abbrev,
                      isDark ? "dark" : "light"
                    )}
                    alt=""
                    width={20}
                    height={20}
                    className="size-5 shrink-0 object-contain"
                  />
                  <span className="font-extrabold text-foreground">
                    {detailAway.abbrev}
                  </span>
                  {modalAwayTag && (
                    <Badge
                      variant="warning"
                      className="px-1 py-0 text-[0.5625rem] font-extrabold uppercase"
                    >
                      {modalAwayTag}
                    </Badge>
                  )}
                  <span className="text-base font-black tabular-nums text-foreground">
                    {modalIsUpcoming ? "–" : (detailAway.score ?? 0)}
                  </span>
                  <Badge
                    variant={
                      isGameLive(detailSource ?? selectedGame)
                        ? "live-solid"
                        : "secondary"
                    }
                    className="px-1.5 py-0 text-[0.625rem] font-bold uppercase tabular-nums"
                  >
                    {detailStatus || "LIVE"}
                  </Badge>
                  <span className="text-base font-black tabular-nums text-foreground">
                    {modalIsUpcoming ? "–" : (detailHome.score ?? 0)}
                  </span>
                  <span className="font-extrabold text-foreground">
                    {detailHome.abbrev}
                  </span>
                  {modalHomeTag && (
                    <Badge
                      variant="warning"
                      className="px-1 py-0 text-[0.5625rem] font-extrabold uppercase"
                    >
                      {modalHomeTag}
                    </Badge>
                  )}
                  <Image
                    unoptimized
                    src={getTeamLogoUrl(
                      detailHome.abbrev,
                      isDark ? "dark" : "light"
                    )}
                    alt=""
                    width={20}
                    height={20}
                    className="size-5 shrink-0 object-contain"
                  />
                </div>
              ) : (
                <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
                  <span className="truncate font-bold text-foreground">
                    {detailAway?.abbrev} @ {detailHome?.abbrev}
                  </span>
                  {detailVenue && (
                    <>
                      <span aria-hidden="true">•</span>
                      <span className="truncate">{detailVenue}</span>
                    </>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-1.5">
                {modalIsUpcoming ? (
                  <Badge variant="secondary" className="px-2.5 py-1 text-xs">
                    Game Preview
                  </Badge>
                ) : (
                  <div
                    role="tablist"
                    aria-label="Game details"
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
                        aria-selected={modalTab === tab.id}
                        disabled={tab.disabled}
                        variant={modalTab === tab.id ? "secondary" : "ghost"}
                        onClick={() => setModalTab(tab.id)}
                        className="h-9 touch-manipulation px-3 text-xs font-bold"
                      >
                        {tab.label}
                      </Button>
                    ))}
                  </div>
                )}

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelectedGame(null)}
                  className="h-10 shrink-0 touch-manipulation gap-1.5 px-3"
                >
                  <X className="size-4" />
                  Close
                </Button>
              </div>
            </div>
          </div>

          {/* Scrollable Modal Content (Hero scrolls cleanly out of the way) */}
          <div
            onScroll={(e) => setModalScrolled(e.currentTarget.scrollTop > 32)}
            className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5"
          >
            {detailSource && (
              <GameArenaHero
                source={detailSource}
                awayTeam={detailAway}
                homeTeam={detailHome}
                compact
              />
            )}

            {detailsLoading ? (
              <div className="space-y-4">
                <Skeleton className="h-36 w-full rounded-xl" />
                <Skeleton className="h-56 w-full rounded-xl" />
              </div>
            ) : detailSource ? (
              modalIsUpcoming ? (
                selectedDetails?.landing ? (
                  <MatchupPreview
                    landing={selectedDetails.landing}
                    awayTeam={detailAway}
                    homeTeam={detailHome}
                  />
                ) : (
                  <Card className="p-8 text-center text-sm text-muted-foreground">
                    Pre-game matchup preview isn&apos;t available yet for this
                    game.
                  </Card>
                )
              ) : (
                <>
                  {modalTab === "summary" && (
                    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_330px]">
                      <div className="min-w-0 space-y-4">
                        <ScoringSummary
                          gameId={String(selectedGame?.id ?? "")}
                          landing={selectedDetails?.landing ?? null}
                          awayTeam={detailAway}
                          homeTeam={detailHome}
                        />
                        <PenaltiesSummary
                          penalties={selectedDetails?.landing?.summary?.penalties}
                        />
                      </div>

                      <div className="space-y-4">
                        <MatchStatsCard
                          landing={selectedDetails?.landing ?? null}
                          rightRail={selectedDetails?.rightRail ?? null}
                          awayTeam={detailAway}
                          homeTeam={detailHome}
                          awayStats={awayBoxStats}
                          homeStats={homeBoxStats}
                        />
                      </div>
                    </div>
                  )}

                  {modalTab === "shotmap" &&
                    (pbpLoading ? (
                      <Skeleton className="h-72 w-full rounded-xl" />
                    ) : modalPlayByPlay ? (
                      <RinkShotMap playByPlay={modalPlayByPlay} />
                    ) : (
                      <Card className="p-8 text-center text-sm text-muted-foreground">
                        Shot map data isn&apos;t available yet for this game.
                      </Card>
                    ))}

                  {modalTab === "boxscore" && hasBoxscorePlayers && (
                    <BoxscoreSheet
                      awayTeam={detailAway}
                      homeTeam={detailHome}
                      awayStats={awayBoxStats}
                      homeStats={homeBoxStats}
                      awayScratches={
                        selectedDetails?.rightRail?.gameInfo?.awayTeam?.scratches
                      }
                      homeScratches={
                        selectedDetails?.rightRail?.gameInfo?.homeTeam?.scratches
                      }
                    />
                  )}
                </>
              )
            ) : (
              <p className="py-10 text-center text-sm text-muted-foreground">
                Game details are not available yet.
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
