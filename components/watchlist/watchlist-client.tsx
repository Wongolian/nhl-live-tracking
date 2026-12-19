"use client";
import { jersey } from "@/lib/jersey";
import { TeamLogoBadge } from "@/components/ui/team-logo-badge";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import {
  ArrowUpRight,
  Check,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import type { PlayerSearchResultItem } from "@/app/api/players/search/route";
import type { WatchlistTonightResponse } from "@/app/api/watchlist/tonight/route";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { LocalDateTime } from "@/components/ui/local-date-time";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { TableSkeleton, ListSkeleton } from "@/components/ui/loading-skeletons";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  calculateGoalieFantasyPoints,
  calculateSkaterFantasyPoints,
  DEFAULT_FANTASY_WEIGHTS,
} from "@/lib/fantasy-scoring";
import { jsonFetcher } from "@/lib/fetcher";
import { formatPlusMinus, formatSavePct } from "@/lib/formatters";
import { isGameLive } from "@/lib/gameStatus";
import { getTeamBarColor } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";
import {
  MAX_WATCHLIST,
  importWatchedPlayers,
  addWatchedPlayer,
  clearWatchlist,
  DEFAULT_WATCHLIST_CATEGORIES,
  FANTASY_CATEGORIES,
  FANTASY_LEAGUE_PRESET,
  removeWatchedPlayer,
  setWatchlistCategories,
  toggleWatchlistCategory,
  useLeagueScoringProfile,
  useWatchlist,
  useWatchlistCategories,
  type FantasyCategoryKey,
  type WatchedPlayer,
} from "@/lib/watchlist";
import { publishWidgetSync, useWidgetSyncKey } from "@/lib/widget-sync";

const STARTER_PLAYERS: WatchedPlayer[] = [
  { id: "8478402", name: "Connor McDavid", teamAbbrev: "EDM", position: "C" },
  { id: "8477492", name: "Nathan MacKinnon", teamAbbrev: "COL", position: "C" },
  { id: "8477934", name: "Leon Draisaitl", teamAbbrev: "EDM", position: "C" },
  { id: "8479318", name: "Auston Matthews", teamAbbrev: "TOR", position: "C" },
  { id: "8476453", name: "Nikita Kucherov", teamAbbrev: "TBL", position: "R" },
  { id: "8480069", name: "Cale Makar", teamAbbrev: "COL", position: "D" },
  { id: "8484144", name: "Connor Bedard", teamAbbrev: "CHI", position: "C" },
  {
    id: "8476945",
    name: "Connor Hellebuyck",
    teamAbbrev: "WPG",
    position: "G",
  },
];

const START_TIME_OPTIONS: Intl.DateTimeFormatOptions = {
  hour: "numeric",
  minute: "2-digit",
};

export function WatchlistClient({ embedded = false }: { embedded?: boolean }) {
  const isDark = useIsDarkTheme();
  const watchlist = useWatchlist();
  const selectedCategoryKeys = useWatchlistCategories();
  const scoringProfile = useLeagueScoringProfile();
  const widgetSyncKey = useWidgetSyncKey();
  const activeWeights = scoringProfile?.weights ?? DEFAULT_FANTASY_WEIGHTS;
  const [syncWarning, setSyncWarning] = useState(false);
  function clearPairedRoster() {
    if (widgetSyncKey)
      void publishWidgetSync(
        { watchlist: [], forceClear: true },
        widgetSyncKey,
      ).then((ok) => setSyncWarning(!ok));
  }
  function removePlayer(id: string) {
    removeWatchedPlayer(id);
    if (watchlist.length === 1) clearPairedRoster();
  }
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");

  const activeCategories = useMemo(
    () =>
      FANTASY_CATEGORIES.filter((c) => selectedCategoryKeys.includes(c.key)),
    [selectedCategoryKeys],
  );

  const highlightKey: FantasyCategoryKey = selectedCategoryKeys.includes(
    "points",
  )
    ? "points"
    : "goals";

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 200);
    return () => clearTimeout(timer);
  }, [query]);

  // Publish non-sensitive fantasy roster, categories, and scoring profile to /api/widget/sync
  // so Corsair iCUE's isolated QtWebEngine browser can display them on /widget.
  useEffect(() => {
    if (!widgetSyncKey || watchlist.length === 0) return;
    const timer = setTimeout(() => {
      publishWidgetSync(
        {
          watchlist,
          categories: selectedCategoryKeys,
          scoringProfile,
        },
        widgetSyncKey,
      );
    }, 400);
    return () => clearTimeout(timer);
  }, [watchlist, selectedCategoryKeys, scoringProfile, widgetSyncKey]);

  const { data: searchData, isLoading: searching } = useSWR<{
    results: PlayerSearchResultItem[];
  }>(
    debounced.length >= 2
      ? `/api/players/search?q=${encodeURIComponent(debounced)}`
      : null,
    jsonFetcher,
    { keepPreviousData: true },
  );

  const idsCsv = useMemo(
    () =>
      watchlist
        .map((p) => p.id)
        .sort()
        .join(","),
    [watchlist],
  );

  const {
    data,
    isLoading,
    error: watchError,
    mutate: retryWatch,
  } = useSWR<WatchlistTonightResponse>(
    idsCsv ? `/api/watchlist/tonight?ids=${encodeURIComponent(idsCsv)}` : null,
    jsonFetcher,
    {
      // Poll every 15s while at least one watched player's game is live; slow to 60s otherwise.
      refreshInterval: (latest) => {
        const hasLive = (latest?.items ?? []).some(
          (i) => i.game && isGameLive(i.game.gameState),
        );
        return hasLive ? 15000 : 60000;
      },
      revalidateOnFocus: true,
    },
  );

  const watchedIdSet = useMemo(
    () => new Set(watchlist.map((p) => p.id)),
    [watchlist],
  );

  const {
    playingSkaters,
    playingGoalies,
    offTonight,
    totals,
    skaterFptsById,
    goalieFptsById,
    tonightSkaterFpts,
    tonightGoalieFpts,
    tonightTotalFpts,
    hasAnyLiveGame,
  } = useMemo(() => {
    const items = data?.items ?? [];
    const pSkaters = items.filter((i) => i.game && i.position !== "G");
    const pGoalies = items.filter((i) => i.game && i.position === "G");
    const off = items.filter((i) => !i.game);

    const agg: Record<FantasyCategoryKey, number> = {
      goals: 0,
      assists: 0,
      points: 0,
      plusMinus: 0,
      ppp: 0,
      ppg: 0,
      shg: 0,
      sha: 0,
      gwg: 0,
      sog: 0,
      hits: 0,
      blockedShots: 0,
      pim: 0,
    };

    const sFptsMap = new Map<string, number>();
    const gFptsMap = new Map<string, number>();
    let sFptsSum = 0;
    let gFptsSum = 0;

    for (const i of pSkaters) {
      const st = i.skaterTonight;
      if (!st) continue;
      agg.goals += st.goals;
      agg.assists += st.assists;
      agg.points += st.points;
      agg.plusMinus += st.plusMinus;
      agg.ppp += st.ppp;
      agg.ppg += st.ppg;
      agg.shg += st.shg;
      agg.sha += st.sha;
      agg.gwg += st.gwg;
      agg.sog += st.sog;
      agg.hits += st.hits;
      agg.blockedShots += st.blockedShots;
      agg.pim += st.pim;

      const fpts = calculateSkaterFantasyPoints(st, i.position, activeWeights);
      sFptsMap.set(i.id, fpts);
      sFptsSum += fpts;
    }

    for (const i of pGoalies) {
      const gt = i.goalieTonight;
      if (!gt) continue;
      const fpts = calculateGoalieFantasyPoints(gt, activeWeights);
      gFptsMap.set(i.id, fpts);
      gFptsSum += fpts;
    }

    // Sort tonight's skaters & goalies by live fantasy points descending
    const sortedSkaters = [...pSkaters].sort(
      (a, b) => (sFptsMap.get(b.id) ?? -999) - (sFptsMap.get(a.id) ?? -999),
    );
    const sortedGoalies = [...pGoalies].sort(
      (a, b) => (gFptsMap.get(b.id) ?? -999) - (gFptsMap.get(a.id) ?? -999),
    );

    const anyLive = [...pSkaters, ...pGoalies].some(
      (i) => i.game && isGameLive(i.game.gameState),
    );

    return {
      playingSkaters: sortedSkaters,
      playingGoalies: sortedGoalies,
      offTonight: off,
      totals: agg,
      skaterFptsById: sFptsMap,
      goalieFptsById: gFptsMap,
      tonightSkaterFpts: Math.round(sFptsSum * 10) / 10,
      tonightGoalieFpts: Math.round(gFptsSum * 10) / 10,
      tonightTotalFpts: Math.round((sFptsSum + gFptsSum) * 10) / 10,
      hasAnyLiveGame: anyLive,
    };
  }, [data?.items, activeWeights]);

  const handleAddSearchHit = (hit: PlayerSearchResultItem) => {
    addWatchedPlayer({
      id: hit.id,
      name: hit.name,
      teamAbbrev: hit.teamAbbrev ?? "NHL",
      position: hit.position,
      headshot: hit.headshot,
    });
    setQuery("");
  };

  return (
    <div
      className={cn(
        "space-y-6",
        !embedded && "mx-auto w-full max-w-360 px-3 sm:px-5 lg:px-6",
      )}
    >
      <div className="section-top">
        {syncWarning && (
          <p role="status">
            Local roster changed. Check pairing settings to retry sync.
          </p>
        )}
        <h2 className="division-title">
          Watchlist · {watchlist.length} / {MAX_WATCHLIST}
          {watchlist.length >= MAX_WATCHLIST && " · Full"}
        </h2>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <Popover>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
              >
                <SlidersHorizontal className="size-3.5" />
                Categories ({activeCategories.length})
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80 space-y-3 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">
                  Tracked Stat Categories
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() =>
                      setWatchlistCategories(DEFAULT_WATCHLIST_CATEGORIES)
                    }
                  >
                    Standard
                  </Button>
                  <Button
                    type="button"
                    size="xs"
                    variant="secondary"
                    onClick={() =>
                      setWatchlistCategories(FANTASY_LEAGUE_PRESET)
                    }
                  >
                    Fantasy Cats
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {FANTASY_CATEGORIES.map((cat) => {
                  const selected = selectedCategoryKeys.includes(cat.key);
                  const isLast = selected && selectedCategoryKeys.length === 1;
                  return (
                    <button
                      key={cat.key}
                      type="button"
                      disabled={isLast}
                      onClick={() => toggleWatchlistCategory(cat.key)}
                      className={cn(
                        "flex cursor-pointer items-center justify-between gap-1.5 rounded-md border px-2 py-1.5 text-left text-xs transition-colors",
                        selected
                          ? "border-primary/50 bg-primary/10 font-semibold text-foreground"
                          : "border-border bg-card text-muted-foreground hover:border-border hover:text-foreground",
                        isLast && "cursor-not-allowed opacity-70",
                      )}
                    >
                      <span className="truncate">{cat.label}</span>
                      <span className="flex shrink-0 items-center gap-1 text-[0.625rem] text-muted-foreground">
                        <span>{cat.shortLabel}</span>
                        {selected && <Check className="size-3 text-primary" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </PopoverContent>
          </Popover>

          {watchlist.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                if (
                  window.confirm(
                    "Remove all watched players from your watchlist and paired display?",
                  )
                ) {
                  clearWatchlist();
                  clearPairedRoster();
                }
              }}
              className="gap-1.5"
            >
              <Trash2 className="size-3.5" />
              Clear Watchlist
            </Button>
          )}
        </div>
      </div>

      {/* Add Player Search Bar */}
      <Card className="p-4">
        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              type="search"
              aria-label="Find a player"
              placeholder="Find a player…"
              className="pl-9"
            />
          </div>

          {debounced.length >= 2 && (
            <div className="rounded-lg border border-border bg-muted/20 p-2">
              {searching && !searchData?.results?.length ? (
                <div className="space-y-1.5">
                  <Skeleton className="h-9 w-full rounded-md" />
                  <Skeleton className="h-9 w-full rounded-md" />
                </div>
              ) : searchData?.results && searchData.results.length > 0 ? (
                <div className="grid grid-cols-1 gap-1 sm:grid-cols-2 lg:grid-cols-3">
                  {searchData.results.slice(0, 9).map((hit) => {
                    const added = watchedIdSet.has(hit.id);
                    return (
                      <button
                        key={hit.id}
                        type="button"
                        disabled={added || watchlist.length >= MAX_WATCHLIST}
                        onClick={() => handleAddSearchHit(hit)}
                        className="flex cursor-pointer items-center justify-between gap-2 rounded-md border border-transparent bg-card px-2.5 py-2 text-left text-xs transition-colors hover:border-primary/40 disabled:cursor-default disabled:opacity-60"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Avatar className="size-9 shrink-0 border border-border/60">
                            <AvatarImage
                              src={hit.headshot}
                              alt={hit.name}
                              className="object-cover"
                            />
                            <AvatarFallback>
                              {hit.teamAbbrev ?? "NHL"}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-foreground">
                              {hit.name}
                            </div>
                            <div className="text-[0.6875rem] text-muted-foreground">
                              {[hit.teamAbbrev, hit.position]
                                .filter(Boolean)
                                .join(" • ")}
                            </div>
                          </div>
                        </div>
                        <Badge variant={added ? "secondary" : "outline"}>
                          {added ? "Watching" : "+ Add"}
                        </Badge>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="py-3 text-center text-xs text-muted-foreground">
                  No players found for &ldquo;{debounced}&rdquo;.
                </p>
              )}
            </div>
          )}

          <div className="starter-choices">
            {STARTER_PLAYERS.map((p) => (
              <button
                key={p.id}
                style={jersey(p.teamAbbrev)}
                disabled={
                  watchedIdSet.has(p.id) || watchlist.length >= MAX_WATCHLIST
                }
                onClick={() => addWatchedPlayer(p)}
              >
                <TeamLogoBadge abbrev={p.teamAbbrev} size="sm" />
                <span>
                  {p.name}
                  <small>
                    {p.teamAbbrev} · {p.position}
                  </small>
                </span>
                {watchedIdSet.has(p.id) ? (
                  <Star size={15} />
                ) : (
                  <Plus size={15} />
                )}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Empty State */}
      {watchlist.length === 0 ? (
        <Empty className="border border-border bg-card">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Star />
            </EmptyMedia>
            <EmptyTitle>Build your lineup</EmptyTitle>
            <EmptyDescription>
              Pick a player above or start with five skaters to see live totals
              here.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                importWatchedPlayers(STARTER_PLAYERS.slice(0, 5));
              }}
            >
              Add five starters
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <>
          {/* Tonight Fantasy Points Command Card + Category Totals */}
          {(playingSkaters.length > 0 || playingGoalies.length > 0) && (
            <div className="space-y-3">
              <Card className="border-primary/25 bg-linear-to-br from-primary/8 via-card to-card">
                <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
                        <Sparkles className="size-3.5" />
                        Tonight&apos;s Fantasy Points
                      </span>
                      {hasAnyLiveGame && (
                        <Badge
                          variant="secondary"
                          className="h-5 gap-1.5 px-2 text-[0.625rem] font-semibold"
                        >
                          <span className="size-1.5 rounded-full bg-live animate-pulse" />
                          Live Scoring
                        </Badge>
                      )}
                      <Badge
                        variant="outline"
                        className="h-5 px-2 text-[0.625rem] font-medium"
                      >
                        {scoringProfile
                          ? `Synced: ${scoringProfile.leagueName}`
                          : "Standard ESPN Scoring"}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {playingSkaters.length} skater
                      {playingSkaters.length === 1 ? "" : "s"} &amp;{" "}
                      {playingGoalies.length} goalie
                      {playingGoalies.length === 1 ? "" : "s"} on tonight&apos;s
                      slate — calculated live from official NHL boxscores.
                    </p>
                  </div>

                  <div className="flex items-center gap-5 self-start sm:self-auto">
                    <div className="text-right">
                      <div className="text-[0.625rem] font-semibold uppercase tracking-wider text-muted-foreground">
                        Skaters
                      </div>
                      <div className="text-base font-bold tabular-nums text-foreground">
                        {tonightSkaterFpts > 0 ? "+" : ""}
                        {tonightSkaterFpts.toFixed(1)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[0.625rem] font-semibold uppercase tracking-wider text-muted-foreground">
                        Goalies
                      </div>
                      <div className="text-base font-bold tabular-nums text-foreground">
                        {tonightGoalieFpts > 0 ? "+" : ""}
                        {tonightGoalieFpts.toFixed(1)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-primary/30 bg-primary/10 px-4 py-2 text-right">
                      <div className="text-[0.625rem] font-bold uppercase tracking-wider text-primary">
                        Total FPTS
                      </div>
                      <div
                        className={cn(
                          "text-2xl font-extrabold leading-tight tabular-nums",
                          tonightTotalFpts > 0
                            ? "text-success"
                            : tonightTotalFpts < 0
                              ? "text-destructive"
                              : "text-foreground",
                        )}
                      >
                        {tonightTotalFpts > 0 ? "+" : ""}
                        {tonightTotalFpts.toFixed(1)}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {playingSkaters.length > 0 && (
                <div className="grid grid-cols-[repeat(auto-fit,minmax(115px,1fr))] gap-2.5">
                  {activeCategories.map((cat) => {
                    const rawVal = totals[cat.key];
                    const display =
                      cat.key === "plusMinus"
                        ? formatPlusMinus(rawVal)
                        : rawVal;
                    const isHighlight = cat.key === highlightKey;
                    return (
                      <Card
                        key={cat.key}
                        className="border-border/80 bg-card/80 p-3 text-center transition-colors hover:border-primary/30"
                      >
                        <div className="text-[0.6875rem] font-medium text-muted-foreground">
                          {cat.label}
                        </div>
                        <div
                          className={
                            isHighlight
                              ? "mt-0.5 text-2xl font-extrabold text-primary tabular-nums"
                              : "mt-0.5 text-xl font-bold text-foreground tabular-nums"
                          }
                        >
                          {display}
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {(watchError || Boolean(data?.missingIds?.length)) && (
            <p role="status">
              Some watched players could not be loaded.{" "}
              <Button onClick={() => void retryWatch()}>Retry players</Button>
            </p>
          )}
          {isLoading && !data && (
            <div className="space-y-3">
              <TableSkeleton label="Loading watchlist" rows={4} />
              <ListSkeleton rows={3} />
            </div>
          )}

          {/* Playing Tonight — Skaters */}
          {playingSkaters.length > 0 && (
            <Card className="overflow-hidden">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  Skaters Playing Tonight ({playingSkaters.length})
                </CardTitle>
                <CardDescription>
                  Live boxscore stats — refreshes automatically every 15s during
                  active games.
                </CardDescription>
              </CardHeader>
              <CardContent className="px-0 pb-2">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="sticky left-0 z-10 bg-card/95 pl-4 backdrop-blur-xs">
                        Player
                      </TableHead>
                      <TableHead>Matchup</TableHead>
                      {activeCategories.map((cat) => (
                        <TableHead
                          key={cat.key}
                          className="text-right"
                          title={cat.label}
                        >
                          {cat.shortLabel}
                        </TableHead>
                      ))}
                      <TableHead className="text-right">TOI</TableHead>
                      <TableHead className="border-l border-border/60 text-right font-bold text-primary">
                        FPTS
                      </TableHead>
                      <TableHead className="w-10 pr-3" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {playingSkaters.map((item) => {
                      const g = item.game!;
                      const live = isGameLive(g.gameState);
                      const teamColor = item.teamAbbrev
                        ? getTeamBarColor(item.teamAbbrev, isDark, "#334155")
                        : undefined;
                      const st = item.skaterTonight;

                      return (
                        <TableRow key={item.id}>
                          <TableCell className="sticky left-0 z-10 bg-card/95 pl-4 backdrop-blur-xs">
                            <Link
                              href={`/player/${item.id}`}
                              className="group inline-flex items-center gap-2.5"
                            >
                              <Avatar
                                className="size-10 shrink-0 border"
                                style={
                                  teamColor
                                    ? { borderColor: teamColor }
                                    : undefined
                                }
                              >
                                <AvatarImage
                                  src={item.headshot ?? undefined}
                                  alt={item.name}
                                  className="object-cover"
                                />
                                <AvatarFallback>
                                  {item.teamAbbrev ?? "NHL"}
                                </AvatarFallback>
                              </Avatar>
                              <div className="min-w-0">
                                <div className="truncate font-semibold text-foreground group-hover:text-primary">
                                  {item.name}
                                </div>
                                <div className="flex items-center gap-1.5 text-[0.6875rem] text-muted-foreground">
                                  {teamColor && (
                                    <span
                                      className="size-2 shrink-0 rounded-full"
                                      style={{ backgroundColor: teamColor }}
                                    />
                                  )}
                                  <span>
                                    {item.teamAbbrev} • {item.position}
                                  </span>
                                </div>
                              </div>
                            </Link>
                          </TableCell>
                          <TableCell>
                            <Link
                              href={`/game/${g.gameId}`}
                              className="inline-flex items-center gap-1.5 text-xs hover:text-primary"
                            >
                              {live && (
                                <span className="size-1.5 rounded-full bg-live animate-pulse" />
                              )}
                              <span className="font-semibold text-foreground">
                                {g.isHome ? "vs" : "@"} {g.opponentAbbrev}
                              </span>
                              <span className="text-muted-foreground tabular-nums">
                                {g.teamScore != null && g.oppScore != null ? (
                                  `${g.teamScore}–${g.oppScore} (${g.statusLabel})`
                                ) : g.startTimeUTC ? (
                                  <LocalDateTime
                                    iso={g.startTimeUTC}
                                    options={START_TIME_OPTIONS}
                                    fallback={g.statusLabel}
                                  />
                                ) : (
                                  g.statusLabel
                                )}
                              </span>
                              <ArrowUpRight className="size-3 text-muted-foreground" />
                            </Link>
                          </TableCell>
                          {activeCategories.map((cat) => {
                            const val = st ? st[cat.key] : null;
                            const formatted =
                              val == null
                                ? "—"
                                : cat.key === "plusMinus"
                                  ? formatPlusMinus(val)
                                  : val;
                            return (
                              <TableCell
                                key={cat.key}
                                className={cn(
                                  "text-right tabular-nums",
                                  cat.key === highlightKey
                                    ? "font-bold text-primary"
                                    : cat.key === "goals"
                                      ? "font-semibold"
                                      : undefined,
                                )}
                              >
                                {formatted}
                              </TableCell>
                            );
                          })}
                          <TableCell className="text-right text-muted-foreground tabular-nums">
                            {st ? st.toi : "—"}
                          </TableCell>
                          <TableCell className="border-l border-border/50 text-right font-bold tabular-nums">
                            {skaterFptsById.has(item.id) ? (
                              <span
                                className={cn(
                                  (skaterFptsById.get(item.id) ?? 0) > 0
                                    ? "text-success"
                                    : (skaterFptsById.get(item.id) ?? 0) < 0
                                      ? "text-destructive"
                                      : "text-muted-foreground",
                                )}
                              >
                                {(skaterFptsById.get(item.id) ?? 0) > 0
                                  ? "+"
                                  : ""}
                                {(skaterFptsById.get(item.id) ?? 0).toFixed(1)}
                              </span>
                            ) : (
                              <span className="font-normal text-muted-foreground">
                                —
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="pr-3 text-right">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Remove ${item.name}`}
                              onClick={() => removePlayer(item.id)}
                            >
                              <Trash2 className="size-3.5 text-muted-foreground hover:text-destructive" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          {/* Playing Tonight — Goalies */}
          {playingGoalies.length > 0 && (
            <Card className="overflow-hidden">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  Goalies Playing Tonight ({playingGoalies.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="px-0 pb-2">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="sticky left-0 z-10 bg-card/95 pl-4 backdrop-blur-xs">
                        Goalie
                      </TableHead>
                      <TableHead>Matchup</TableHead>
                      <TableHead className="text-right">SV</TableHead>
                      <TableHead className="text-right">SA</TableHead>
                      <TableHead className="text-right">GA</TableHead>
                      <TableHead className="text-right">SV%</TableHead>
                      <TableHead className="text-right">DEC</TableHead>
                      <TableHead className="text-right">TOI</TableHead>
                      <TableHead className="border-l border-border/60 text-right font-bold text-primary">
                        FPTS
                      </TableHead>
                      <TableHead className="w-10 pr-3" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {playingGoalies.map((item) => {
                      const g = item.game!;
                      const gt = item.goalieTonight;
                      return (
                        <TableRow key={item.id}>
                          <TableCell className="sticky left-0 z-10 bg-card/95 pl-4 backdrop-blur-xs">
                            <Link
                              href={`/player/${item.id}`}
                              className="inline-flex items-center gap-2.5 font-semibold text-foreground hover:text-primary"
                            >
                              <Avatar
                                className="size-10 shrink-0 border"
                                style={
                                  item.teamAbbrev
                                    ? {
                                        borderColor: getTeamBarColor(
                                          item.teamAbbrev,
                                          isDark,
                                          "#334155",
                                        ),
                                      }
                                    : undefined
                                }
                              >
                                <AvatarImage
                                  src={item.headshot ?? undefined}
                                  alt={item.name}
                                  className="object-cover"
                                />
                                <AvatarFallback>
                                  {item.teamAbbrev ?? "NHL"}
                                </AvatarFallback>
                              </Avatar>
                              <div>
                                <div>{item.name}</div>
                                <div className="text-[0.6875rem] font-normal text-muted-foreground">
                                  {item.teamAbbrev} • G
                                </div>
                              </div>
                            </Link>
                          </TableCell>
                          <TableCell>
                            <Link
                              href={`/game/${g.gameId}`}
                              className="text-xs font-medium hover:text-primary"
                            >
                              {g.isHome ? "vs" : "@"} {g.opponentAbbrev} •{" "}
                              {g.statusLabel}
                            </Link>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {gt ? gt.saves : "—"}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {gt ? gt.shotsAgainst : "—"}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {gt ? gt.goalsAgainst : "—"}
                          </TableCell>
                          <TableCell className="text-right font-bold text-primary tabular-nums">
                            {gt ? formatSavePct(gt.savePctg) : "—"}
                          </TableCell>
                          <TableCell className="text-right font-semibold">
                            {gt?.decision ?? "—"}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground tabular-nums">
                            {gt ? gt.toi : "—"}
                          </TableCell>
                          <TableCell className="border-l border-border/50 text-right font-bold tabular-nums">
                            {goalieFptsById.has(item.id) ? (
                              <span
                                className={cn(
                                  (goalieFptsById.get(item.id) ?? 0) > 0
                                    ? "text-success"
                                    : (goalieFptsById.get(item.id) ?? 0) < 0
                                      ? "text-destructive"
                                      : "text-muted-foreground",
                                )}
                              >
                                {(goalieFptsById.get(item.id) ?? 0) > 0
                                  ? "+"
                                  : ""}
                                {(goalieFptsById.get(item.id) ?? 0).toFixed(1)}
                              </span>
                            ) : (
                              <span className="font-normal text-muted-foreground">
                                —
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="pr-3 text-right">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Remove ${item.name}`}
                              onClick={() => removePlayer(item.id)}
                            >
                              <Trash2 className="size-3.5 text-muted-foreground hover:text-destructive" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          {/* Off Tonight */}
          {offTonight.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  Off Tonight ({offTonight.length})
                </CardTitle>
                <CardDescription>
                  No game on today&apos;s slate — season totals shown.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {offTonight.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/20 p-2.5"
                  >
                    <Link
                      href={`/player/${item.id}`}
                      className="flex min-w-0 items-center gap-2.5"
                    >
                      <Avatar
                        className="size-11 shrink-0 border"
                        style={
                          item.teamAbbrev
                            ? {
                                borderColor: getTeamBarColor(
                                  item.teamAbbrev,
                                  isDark,
                                  "#334155",
                                ),
                              }
                            : undefined
                        }
                      >
                        <AvatarImage
                          src={item.headshot ?? undefined}
                          alt={item.name}
                          className="object-cover"
                        />
                        <AvatarFallback>
                          {item.teamAbbrev ?? "NHL"}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-foreground hover:text-primary">
                          {item.name}
                        </div>
                        <div className="truncate text-xs text-muted-foreground tabular-nums">
                          {item.teamAbbrev} • {item.seasonSummary}
                        </div>
                      </div>
                    </Link>

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Remove ${item.name}`}
                      onClick={() => removePlayer(item.id)}
                    >
                      <Trash2 className="size-3.5 text-muted-foreground hover:text-destructive" />
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
