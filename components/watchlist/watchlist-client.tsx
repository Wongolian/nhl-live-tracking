"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import useSWR from "swr";
import {
  ArrowUpRight,
  Check,
  Plus,
  Search,
  SlidersHorizontal,
  Star,
  Trash2,
  UserPlus,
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
import { Input } from "@/components/ui/input";
import { LocalDateTime } from "@/components/ui/local-date-time";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { jsonFetcher } from "@/lib/fetcher";
import { formatPlusMinus, formatSavePct } from "@/lib/formatters";
import { isGameLive } from "@/lib/gameStatus";
import { getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";
import {
  addWatchedPlayer,
  clearWatchlist,
  DEFAULT_WATCHLIST_CATEGORIES,
  FANTASY_CATEGORIES,
  FANTASY_LEAGUE_PRESET,
  removeWatchedPlayer,
  setWatchlistCategories,
  toggleWatchlistCategory,
  useWatchlist,
  useWatchlistCategories,
  type FantasyCategoryKey,
  type WatchedPlayer,
} from "@/lib/watchlist";

const STARTER_PLAYERS: WatchedPlayer[] = [
  { id: "8478402", name: "Connor McDavid", teamAbbrev: "EDM", position: "C" },
  { id: "8477492", name: "Nathan MacKinnon", teamAbbrev: "COL", position: "C" },
  { id: "8477934", name: "Leon Draisaitl", teamAbbrev: "EDM", position: "C" },
  { id: "8479318", name: "Auston Matthews", teamAbbrev: "TOR", position: "C" },
  { id: "8476453", name: "Nikita Kucherov", teamAbbrev: "TBL", position: "R" },
  { id: "8480069", name: "Cale Makar", teamAbbrev: "COL", position: "D" },
  { id: "8484144", name: "Connor Bedard", teamAbbrev: "CHI", position: "C" },
  { id: "8476945", name: "Connor Hellebuyck", teamAbbrev: "WPG", position: "G" },
];

const START_TIME_OPTIONS: Intl.DateTimeFormatOptions = {
  hour: "numeric",
  minute: "2-digit",
};

export function WatchlistClient() {
  const isDark = useIsDarkTheme();
  const watchlist = useWatchlist();
  const selectedCategoryKeys = useWatchlistCategories();
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");

  const activeCategories = useMemo(
    () =>
      FANTASY_CATEGORIES.filter((c) => selectedCategoryKeys.includes(c.key)),
    [selectedCategoryKeys]
  );

  const highlightKey: FantasyCategoryKey = selectedCategoryKeys.includes(
    "points"
  )
    ? "points"
    : "goals";

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 200);
    return () => clearTimeout(timer);
  }, [query]);

  const { data: searchData, isLoading: searching } = useSWR<{
    results: PlayerSearchResultItem[];
  }>(
    debounced.length >= 2
      ? `/api/players/search?q=${encodeURIComponent(debounced)}`
      : null,
    jsonFetcher,
    { keepPreviousData: true }
  );

  const idsCsv = useMemo(
    () => watchlist.map((p) => p.id).join(","),
    [watchlist]
  );

  const { data, isLoading } = useSWR<WatchlistTonightResponse>(
    idsCsv ? `/api/watchlist/tonight?ids=${encodeURIComponent(idsCsv)}` : null,
    jsonFetcher,
    {
      refreshInterval: (latest) => {
        const hasLive = (latest?.items ?? []).some(
          (i) => i.game && isGameLive(i.game.gameState)
        );
        return hasLive ? 15000 : 60000;
      },
      revalidateOnFocus: true,
    }
  );

  const watchedIdSet = useMemo(
    () => new Set(watchlist.map((p) => p.id)),
    [watchlist]
  );

  const { playingSkaters, playingGoalies, offTonight, totals } = useMemo(() => {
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
    }

    return {
      playingSkaters: pSkaters,
      playingGoalies: pGoalies,
      offTonight: off,
      totals: agg,
    };
  }, [data?.items]);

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
    <div className="mx-auto w-full max-w-[1440px] space-y-6 px-3 sm:px-5 lg:px-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Star className="size-5 fill-amber-400 text-amber-500" />
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Player Watchlist
            </h1>
            <Badge variant="secondary" className="tabular-nums">
              {watchlist.length} / 24
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Track your fantasy hockey roster or favorite players with live
            tonight boxscores automatically refreshing across every game.
          </p>
        </div>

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
                  const isLast =
                    selected && selectedCategoryKeys.length === 1;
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
                        isLast && "cursor-not-allowed opacity-70"
                      )}
                    >
                      <span className="truncate">{cat.label}</span>
                      <span className="flex shrink-0 items-center gap-1 text-[10px] text-muted-foreground">
                        <span>{cat.shortLabel}</span>
                        {selected && (
                          <Check className="size-3 text-primary" />
                        )}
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
              onClick={clearWatchlist}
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
              placeholder="Search any NHL player to add to your watchlist…"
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
                        disabled={added}
                        onClick={() => handleAddSearchHit(hit)}
                        className="flex cursor-pointer items-center justify-between gap-2 rounded-md border border-transparent bg-card px-2.5 py-2 text-left text-xs transition-colors hover:border-primary/40 disabled:cursor-default disabled:opacity-60"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <Avatar className="size-7 shrink-0">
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
                            <div className="text-[11px] text-muted-foreground">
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

          {/* Quick-add popular stars */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
              <UserPlus className="size-3.5" />
              Quick add:
            </span>
            {STARTER_PLAYERS.map((p) => {
              const added = watchedIdSet.has(p.id);
              return (
                <Button
                  key={p.id}
                  type="button"
                  size="xs"
                  variant={added ? "secondary" : "outline"}
                  disabled={added}
                  onClick={() => addWatchedPlayer(p)}
                  className="gap-1 rounded-full"
                >
                  {!added && <Plus className="size-3" />}
                  {p.name} ({p.teamAbbrev})
                </Button>
              );
            })}
          </div>
        </div>
      </Card>

      {/* Empty State */}
      {watchlist.length === 0 ? (
        <Card className="flex flex-col items-center justify-center gap-3 py-14 text-center">
          <Star className="size-8 text-muted-foreground/50" />
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-foreground">
              Your watchlist is empty
            </h2>
            <p className="max-w-md text-xs text-muted-foreground">
              Search above, click any Quick Add star, or tap the Watch button on
              any player profile to follow their live stats every game night.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              STARTER_PLAYERS.slice(0, 5).forEach(addWatchedPlayer);
            }}
          >
            Load 5-Player Starter Pack
          </Button>
        </Card>
      ) : (
        <>
          {/* Combined Skater Totals Strip */}
          {playingSkaters.length > 0 && (
            <div className="grid grid-cols-[repeat(auto-fit,minmax(125px,1fr))] gap-2.5">
              {activeCategories.map((cat) => {
                const rawVal = totals[cat.key];
                const display =
                  cat.key === "plusMinus" ? formatPlusMinus(rawVal) : rawVal;
                const isHighlight = cat.key === highlightKey;
                return (
                  <Card key={cat.key} className="p-3 text-center">
                    <div className="text-[11px] font-medium text-muted-foreground">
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

          {isLoading && !data && (
            <div className="space-y-3">
              <Skeleton className="h-44 w-full rounded-xl" />
              <Skeleton className="h-32 w-full rounded-xl" />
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
                      <TableHead className="w-10 pr-3" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {playingSkaters.map((item) => {
                      const g = item.game!;
                      const live = isGameLive(g.gameState);
                      const logo = item.teamAbbrev
                        ? getTeamLogoUrl(
                            item.teamAbbrev,
                            isDark ? "dark" : "light"
                          )
                        : null;
                      const st = item.skaterTonight;

                      return (
                        <TableRow key={item.id}>
                          <TableCell className="sticky left-0 z-10 bg-card/95 pl-4 backdrop-blur-xs">
                            <Link
                              href={`/player/${item.id}`}
                              className="group inline-flex items-center gap-2.5"
                            >
                              <Avatar className="size-8 shrink-0">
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
                                <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                                  {logo && (
                                    <Image
                                      src={logo}
                                      alt=""
                                      width={12}
                                      height={12}
                                      unoptimized
                                      className="size-3 object-contain"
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
                                      : undefined
                                )}
                              >
                                {formatted}
                              </TableCell>
                            );
                          })}
                          <TableCell className="text-right text-muted-foreground tabular-nums">
                            {st ? st.toi : "—"}
                          </TableCell>
                          <TableCell className="pr-3 text-right">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Remove ${item.name}`}
                              onClick={() => removeWatchedPlayer(item.id)}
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
                              <Avatar className="size-8 shrink-0">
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
                                <div className="text-[11px] font-normal text-muted-foreground">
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
                          <TableCell className="pr-3 text-right">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Remove ${item.name}`}
                              onClick={() => removeWatchedPlayer(item.id)}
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
                      <Avatar className="size-9 shrink-0">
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
                      onClick={() => removeWatchedPlayer(item.id)}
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
