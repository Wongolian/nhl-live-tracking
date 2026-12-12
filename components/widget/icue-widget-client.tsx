"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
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
import { BoxscoreSheet } from "@/components/game/boxscore-sheet";
import { PeriodLinescoreCard } from "@/components/game/game-extras";
import { GameHeroBanner } from "@/components/game/game-hero-banner";
import { GameStatsBarCard } from "@/components/game/game-right-rail";
import { MatchupPreview } from "@/components/game/matchup-preview";
import { PenaltiesSummary } from "@/components/game/penalties-summary";
import { ScoringSummary } from "@/components/game/scoring-summary";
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
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { TeamLogoBadge } from "@/components/ui/team-logo-badge";
import {
  gameDetailsKey,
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
import type {
  NhlGameDetailsPayload,
  NhlScoreboardGame,
  NhlScoreboardResponse,
} from "@/lib/nhl";
import {
  getDistinctTeamBarColors,
  getTeamByAbbrev,
} from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";
import {
  getWidgetSyncUrl,
  sanitizeSyncKey,
  useWidgetSyncKey,
} from "@/lib/widget-sync";
import { WidgetFantasyView } from "./widget-fantasy-view";
import {
  WidgetSettingsDialog,
  type WidgetDensity,
} from "./widget-settings-dialog";
import { WidgetSpotlightView } from "./widget-spotlight-view";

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

export function IcueWidgetClient() {
  const searchParams = useSearchParams();
  const isDark = useIsDarkTheme();
  const storedFavorite = useFavoriteTeam();
  const storedSyncKey = useWidgetSyncKey();
  const alertsConfig = useGoalAlertsConfig();
  const [isOffline, setIsOffline] = useState(false);

  const urlSyncKey = sanitizeSyncKey(searchParams.get("sync"));
  const effectiveSyncKey = urlSyncKey ?? storedSyncKey;

  const { data: syncedWidget } = useSWR<WidgetSyncPayload>(
    getWidgetSyncUrl(effectiveSyncKey),
    jsonFetcher,
    {
      refreshInterval: 60000,
      revalidateOnFocus: true,
    }
  );

  const teamParam = searchParams.get("team")?.trim().toUpperCase() ?? "";
  const effectiveFavoriteTeam = TEAM_ABBREV_REGEX.test(teamParam)
    ? teamParam
    : (storedFavorite ?? syncedWidget?.favoriteTeam ?? null);

  const [filter, setFilter] = useState<WidgetFilter>(() =>
    parseFilterParam(searchParams.get("filter"))
  );
  const [viewMode, setViewMode] = useState<WidgetViewMode>(() => {
    const m = searchParams.get("mode");
    if (m === "spotlight" || m === "fantasy") return m;
    return "grid";
  });
  const [density, setDensity] = useState<WidgetDensity>(() =>
    searchParams.get("density") === "compact" ? "compact" : "standard"
  );
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const [selectedGame, setSelectedGame] = useState<NhlScoreboardGame | null>(
    null
  );
  const [modalTab, setModalTab] = useState<"summary" | "stats" | "boxscore">(
    "summary"
  );
  const [modalScrolled, setModalScrolled] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState<number>(0);

  useEffect(() => {
    const initId = window.setTimeout(() => setNowMs(Date.now()), 0);
    const id = window.setInterval(() => setNowMs(Date.now()), 5_000);
    return () => {
      window.clearTimeout(initId);
      window.clearInterval(id);
    };
  }, []);

  // Scope auto-hiding scrollbars to /widget and reveal them only while scrolling.
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-widget-mode", "true");
    const timers = new Map<HTMLElement, number>();

    const handleScroll = (event: Event) => {
      const target = event.target;
      const el =
        target instanceof HTMLElement ? target : document.documentElement;
      el.setAttribute("data-widget-scrolling", "true");

      const prevTimer = timers.get(el);
      if (prevTimer != null) {
        window.clearTimeout(prevTimer);
      }
      const nextTimer = window.setTimeout(() => {
        el.removeAttribute("data-widget-scrolling");
        timers.delete(el);
      }, 800);
      timers.set(el, nextTimer);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    document.addEventListener("scroll", handleScroll, {
      capture: true,
      passive: true,
    });

    return () => {
      window.removeEventListener("scroll", handleScroll);
      document.removeEventListener("scroll", handleScroll, { capture: true });
      for (const [el, timerId] of timers.entries()) {
        window.clearTimeout(timerId);
        el.removeAttribute("data-widget-scrolling");
      }
      timers.clear();
      root.removeAttribute("data-widget-mode");
      root.removeAttribute("data-widget-scrolling");
    };
  }, []);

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
        const ts = Date.now();
        setLastUpdatedAt(ts);
        setNowMs(ts);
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

  const [detailAwayColor, detailHomeColor] = getDistinctTeamBarColors(
    detailAway?.abbrev,
    detailHome?.abbrev,
    isDark
  );
  const detailVenue = detailSource?.venue?.default ?? "";
  const detailStatus = selectedGame ? getGameStatusLabel(selectedGame) : "";

  const openModalForGame = (game: NhlScoreboardGame) => {
    setModalTab("summary");
    setModalScrolled(false);
    setSelectedGame(game);
  };

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-400 flex-col gap-3 px-3 pt-3 pb-4 sm:px-4">
      {/* Compact 44px Touch-Friendly Header Bar */}
      <header className="sticky top-2 z-30 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-border bg-card/95 px-3 py-2 shadow-sm backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-base font-extrabold tracking-tight text-foreground">
            NHL Live
          </span>

          {liveCount > 0 && (
            <Badge variant="live-solid" className="gap-1.5 px-2.5 py-0.5 text-xs">
              <span className="size-1.5 rounded-full bg-white animate-pulse" />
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
                className="size-8 touch-manipulation p-0"
              >
                <ChevronLeft className="size-4" />
              </Button>
              <button
                type="button"
                onClick={() => setSelectedDate(null)}
                title="Jump to Today"
                className={cn(
                  "h-8 touch-manipulation rounded-md px-2 text-xs font-semibold tabular-nums transition-colors hover:bg-accent",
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
                className="size-8 touch-manipulation p-0"
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
          )}

          {/* Live Heartbeat Indicator */}
          {lastUpdatedAt != null && (
            <span className="hidden items-center gap-1.5 text-xs font-medium text-muted-foreground tabular-nums md:inline-flex">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              {formatHeartbeat(lastUpdatedAt, nowMs)}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Touch-friendly Filter Pills (Grid Mode) */}
          {viewMode === "grid" && (
            <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/40 p-1">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "live", label: "Live" },
                  { id: "final", label: "Final" },
                ] as const
              ).map((opt) => (
                <Button
                  key={opt.id}
                  type="button"
                  variant={filter === opt.id ? "secondary" : "ghost"}
                  onClick={() => setFilter(opt.id)}
                  className="h-9 touch-manipulation px-3.5 text-xs font-semibold"
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          )}

          {/* 3-Way Mode Switcher: Grid | Spotlight | Fantasy */}
          <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/40 p-1">
            {(
              [
                { id: "grid", label: "Grid", icon: LayoutGrid },
                { id: "spotlight", label: "Spotlight", icon: Tv },
                { id: "fantasy", label: "Fantasy", icon: Trophy },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              return (
                <Button
                  key={opt.id}
                  type="button"
                  variant={viewMode === opt.id ? "secondary" : "ghost"}
                  onClick={() => setViewMode(opt.id)}
                  className="h-9 touch-manipulation gap-1.5 px-3 text-xs font-bold"
                >
                  <Icon className="size-3.5" />
                  <span>{opt.label}</span>
                </Button>
              );
            })}
          </div>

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
      ) : viewMode === "fantasy" ? (
        <WidgetFantasyView
          syncKey={effectiveSyncKey}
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
          onOpenFullModal={openModalForGame}
        />
      ) : sortedGames.length === 0 ? (
        <Card className="flex flex-1 items-center justify-center p-10 text-center text-sm text-muted-foreground">
          No games match this filter right now.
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

            const [awayColor, homeColor] = getDistinctTeamBarColors(
              awayTeam.abbrev,
              homeTeam.abbrev,
              isDark
            );
            const statusLabel = getGameStatusLabel(game);
            const awayTag = live
              ? getTeamSituationTag(game.situation, "away")
              : null;
            const homeTag = live
              ? getTeamSituationTag(game.situation, "home")
              : null;
            const awayLeading = (awayTeam.score ?? 0) > (homeTeam.score ?? 0);
            const homeLeading = (homeTeam.score ?? 0) > (awayTeam.score ?? 0);

            const footerText = upcoming
              ? getBroadcastSummary(game.tvBroadcasts) || "Broadcast TBD"
              : live
                ? getLatestGoalSummary(game.goals) ||
                  getBroadcastSummary(game.tvBroadcasts) ||
                  "Live action"
                : getFinalGameFooter(game) || "Final";

            const isCompact = density === "compact";

            return (
              <button
                key={game.id}
                type="button"
                onClick={() => openModalForGame(game)}
                style={{
                  backgroundImage: isDark
                    ? `linear-gradient(135deg, ${awayColor}26 0%, transparent 44%, transparent 56%, ${homeColor}26 100%)`
                    : `linear-gradient(135deg, ${awayColor}16 0%, transparent 44%, transparent 56%, ${homeColor}16 100%)`,
                }}
                className={cn(
                  "group flex w-full touch-manipulation flex-col overflow-hidden rounded-xl border bg-card text-left shadow-xs transition-transform active:scale-[0.985] hover:border-primary/50",
                  isCompact ? "min-h-24" : "min-h-40",
                  isFavGame
                    ? "border-amber-400/70 ring-1 ring-amber-400/40"
                    : "border-border"
                )}
              >
                {/* Dual-Team Broadcast Accent Stripe */}
                <div className="flex h-1.5 w-full">
                  <div
                    className="w-1/2"
                    style={{ backgroundColor: awayColor }}
                  />
                  <div
                    className="w-1/2"
                    style={{ backgroundColor: homeColor }}
                  />
                </div>

                {/* Status Row */}
                <div
                  className={cn(
                    "flex items-center justify-between gap-2",
                    isCompact ? "px-2.5 pt-2 pb-1" : "px-3.5 pt-3 pb-1.5"
                  )}
                >
                  <div className="flex items-center gap-1.5">
                    {isFavGame && (
                      <Star className="size-4 shrink-0 fill-amber-400 text-amber-500" />
                    )}
                    {live ? (
                      <Badge
                        variant="live-solid"
                        className={cn(
                          "gap-1.5 px-2 py-0.5 font-bold",
                          isCompact ? "text-[0.6875rem]" : "text-xs"
                        )}
                      >
                        <span className="size-1.5 rounded-full bg-white animate-pulse" />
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

                {/* Away + Home Rows */}
                <div
                  className={cn(
                    "flex flex-1 flex-col justify-center",
                    isCompact ? "gap-1.5 px-2.5 pb-2" : "gap-2.5 px-3.5 py-2"
                  )}
                >
                  {[
                    {
                      team: awayTeam,
                      losing: finished && homeLeading,
                      tag: awayTag,
                      color: awayColor,
                    },
                    {
                      team: homeTeam,
                      losing: finished && awayLeading,
                      tag: homeTag,
                      color: homeColor,
                    },
                  ].map(({ team, losing, tag, color }, idx) => {
                    const commonName =
                      team.commonName?.default ??
                      getTeamByAbbrev(team.abbrev)?.commonName ??
                      "";
                    return (
                      <div
                        key={`${team.abbrev}-${idx}`}
                        className={cn(
                          "flex items-center justify-between gap-2",
                          losing && "opacity-55"
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={cn(
                              "shrink-0 rounded-full",
                              isCompact ? "h-5 w-0.5" : "h-7 w-1"
                            )}
                            style={{ backgroundColor: color }}
                          />
                          <TeamLogoBadge
                            abbrev={team.abbrev}
                            size={isCompact ? "sm" : "lg"}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={cn(
                                  "font-extrabold tracking-tight text-foreground",
                                  isCompact ? "text-xs" : "text-base"
                                )}
                              >
                                {team.abbrev}
                              </span>
                              {!isCompact && commonName && (
                                <span className="truncate text-sm font-medium text-muted-foreground">
                                  {commonName}
                                </span>
                              )}
                              {tag && (
                                <Badge
                                  variant="warning"
                                  className="px-1.5 py-0 text-[0.625rem] font-extrabold uppercase"
                                >
                                  {tag}
                                </Badge>
                              )}
                            </div>
                            {!isCompact && !upcoming && team.sog != null && (
                              <div className="text-xs font-medium text-muted-foreground tabular-nums">
                                SOG {team.sog}
                              </div>
                            )}
                          </div>
                        </div>

                        {upcoming ? (
                          !isCompact && team.record ? (
                            <span className="shrink-0 text-sm font-bold tabular-nums text-muted-foreground">
                              {team.record}
                            </span>
                          ) : (
                            <span className="shrink-0 text-base font-bold tabular-nums text-muted-foreground/60">
                              –
                            </span>
                          )
                        ) : (
                          <span
                            className={cn(
                              "shrink-0 font-black tracking-tight tabular-nums text-foreground",
                              isCompact ? "text-xl" : "text-3xl"
                            )}
                          >
                            {team.score ?? 0}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {!isCompact && (
                  <>
                    <Separator />
                    <div className="truncate px-3.5 py-2 text-xs font-medium text-muted-foreground">
                      {footerText}
                    </div>
                  </>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Unified Touch Settings Hub & 32-Team Picker Dialogs */}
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
            <div className="flex h-1 w-full">
              <div
                className="w-1/2"
                style={{ backgroundColor: detailAwayColor }}
              />
              <div
                className="w-1/2"
                style={{ backgroundColor: detailHomeColor }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
              {modalScrolled && detailAway && detailHome ? (
                <div className="flex min-w-0 items-center gap-2 text-xs">
                  <TeamLogoBadge abbrev={detailAway.abbrev} size="xs" />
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
                  <TeamLogoBadge abbrev={detailHome.abbrev} size="xs" />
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
                  <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/40 p-1">
                    {(
                      [
                        { id: "summary", label: "Summary", disabled: false },
                        { id: "stats", label: "Stats", disabled: false },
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
                        disabled={tab.disabled}
                        variant={modalTab === tab.id ? "secondary" : "ghost"}
                        onClick={() => setModalTab(tab.id)}
                        className="h-8 touch-manipulation px-3 text-xs font-bold"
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
              <GameHeroBanner
                source={detailSource}
                awayTeam={detailAway}
                homeTeam={detailHome}
                isUpcoming={modalIsUpcoming}
                compact
                situation={modalSituation}
                linescorePeriods={
                  selectedDetails?.rightRail?.linescore?.byPeriod ??
                  selectedDetails?.landing?.summary?.linescore?.byPeriod ??
                  []
                }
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
                        <PeriodLinescoreCard
                          landing={selectedDetails?.landing ?? null}
                          awayTeam={detailAway}
                          homeTeam={detailHome}
                        />
                        <GameStatsBarCard
                          teamGameStats={selectedDetails?.rightRail?.teamGameStats}
                          awayTeam={detailAway}
                          homeTeam={detailHome}
                        />
                      </div>
                    </div>
                  )}

                  {modalTab === "stats" && (
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                      <PeriodLinescoreCard
                        landing={selectedDetails?.landing ?? null}
                        awayTeam={detailAway}
                        homeTeam={detailHome}
                      />
                      <GameStatsBarCard
                        teamGameStats={selectedDetails?.rightRail?.teamGameStats}
                        awayTeam={detailAway}
                        homeTeam={detailHome}
                      />
                    </div>
                  )}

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
