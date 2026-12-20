"use client";

import { useMemo, useState } from "react";
import { Star, Trophy } from "lucide-react";
import useSWR from "swr";
import type { WidgetSyncPayload } from "@/app/api/widget/sync/route";
import type {
  WatchlistTonightItem,
  WatchlistTonightResponse,
} from "@/app/api/watchlist/tonight/route";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { TeamLogoBadge } from "@/components/ui/team-logo-badge";
import {
  calculateGoalieFantasyPoints,
  calculateSkaterFantasyPoints,
  DEFAULT_FANTASY_WEIGHTS,
} from "@/lib/fantasy-scoring";
import { jsonFetcher } from "@/lib/fetcher";
import { formatSavePct } from "@/lib/formatters";
import { isGameFinished, isGameLive, isGameUpcoming } from "@/lib/gameStatus";
import { getTeamBarColor } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";
import {
  useLeagueScoringProfile,
  useWatchlist,
  useWatchlistCategories,
} from "@/lib/watchlist";
import { getWidgetSyncUrl, useWidgetSyncKey } from "@/lib/widget-sync";

type FantasyFilter = "all" | "live" | "final";

const TIME_OPTIONS: Intl.DateTimeFormatOptions = {
  hour: "numeric",
  minute: "2-digit",
};

interface ActiveFantasyRow {
  item: WatchlistTonightItem;
  fpts: number;
  live: boolean;
  finished: boolean;
  upcoming: boolean;
}

export function WidgetFantasyView({
  onSelectGameId,
  syncKey,
  synced: syncedProp,
  syncing: syncingProp,
}: {
  onSelectGameId: (gameId: number) => void;
  syncKey?: string | null;
  synced?: WidgetSyncPayload;
  syncing?: boolean;
}) {
  const isDark = useIsDarkTheme();
  const watchlist = useWatchlist();
  const scoringProfile = useLeagueScoringProfile();
  const categories = useWatchlistCategories();
  const storedSyncKey = useWidgetSyncKey();
  const effectiveSyncKey = syncKey !== undefined ? syncKey : storedSyncKey;
  const [filter, setFilter] = useState<FantasyFilter>("all");
  const [includeBench, setIncludeBench] = useState(false);

  const useInternalSync = syncedProp === undefined && syncingProp === undefined;
  const { data: fetchedSynced, isLoading: fetchedSyncing } =
    useSWR<WidgetSyncPayload>(
      useInternalSync && effectiveSyncKey ? getWidgetSyncUrl(effectiveSyncKey) : null,
      jsonFetcher,
      {
        refreshInterval: 30000,
        revalidateOnFocus: true,
      }
    );

  const synced = syncedProp ?? fetchedSynced;
  const syncing = syncingProp ?? fetchedSyncing;

  const effectiveWatchlist = useMemo(
    () => (synced?.watchlist?.length ? synced.watchlist : watchlist),
    [synced?.watchlist, watchlist]
  );
  const effectiveProfile = synced?.scoringProfile ?? scoringProfile;
  const effectiveCategories = useMemo(
    () => (synced?.categories?.length ? synced.categories : categories),
    [synced?.categories, categories]
  );

  const weights = effectiveProfile?.weights ?? DEFAULT_FANTASY_WEIGHTS;
  const idsCsv = useMemo(
    () =>
      effectiveWatchlist
        .map((p) => p.id)
        .sort()
        .join(","),
    [effectiveWatchlist]
  );

  const { data, isLoading } = useSWR<WatchlistTonightResponse>(
    idsCsv ? `/api/watchlist/tonight?ids=${encodeURIComponent(idsCsv)}` : null,
    jsonFetcher,
    {
      refreshInterval: (latest) => {
        const hasLive = (latest?.items ?? []).some(
          (i) => i.game && isGameLive(i.game.gameState)
        );
        return hasLive ? 20000 : 60000;
      },
      revalidateOnFocus: true,
    }
  );

  const slotById = useMemo(() => {
    const map = new Map<
      string,
      { lineupSlot?: string; slotGroup?: "active" | "bench" | "ir" }
    >();
    for (const p of effectiveWatchlist) {
      map.set(p.id, { lineupSlot: p.lineupSlot, slotGroup: p.slotGroup });
    }
    return map;
  }, [effectiveWatchlist]);

  const { activeRows, benchActiveCount } = useMemo<{
    activeRows: ActiveFantasyRow[];
    benchActiveCount: number;
  }>(() => {
    const raw = (data?.items ?? []).filter((i) => i.game != null);
    let benchCount = 0;
    const mapped: ActiveFantasyRow[] = [];

    for (const item of raw) {
      const slot = slotById.get(item.id);
      const isBenchOrIr =
        slot?.slotGroup === "bench" || slot?.slotGroup === "ir";
      if (isBenchOrIr) {
        benchCount += 1;
        if (!includeBench) continue;
      }

      const g = item.game!;
      const live = isGameLive(g.gameState);
      const finished = isGameFinished(g.gameState);
      const upcoming = isGameUpcoming(g.gameState);

      let fpts = 0;
      if (item.skaterTonight) {
        fpts = calculateSkaterFantasyPoints(
          item.skaterTonight,
          item.position,
          weights
        );
      } else if (item.goalieTonight) {
        fpts = calculateGoalieFantasyPoints(item.goalieTonight, weights);
      }

      mapped.push({ item, fpts, live, finished, upcoming });
    }

    // Live first -> highest FPTS -> finished -> upcoming
    mapped.sort((a, b) => {
      if (a.live !== b.live) return a.live ? -1 : 1;
      if (a.upcoming !== b.upcoming) return a.upcoming ? 1 : -1;
      return b.fpts - a.fpts;
    });

    return { activeRows: mapped, benchActiveCount: benchCount };
  }, [data?.items, weights, slotById, includeBench]);

  const totals = useMemo(() => {
    let fpts = 0;
    let goals = 0;
    let assists = 0;
    let points = 0;
    let ppp = 0;
    let sog = 0;
    let hits = 0;
    let blocks = 0;
    let saves = 0;
    let shotsAgainst = 0;
    let hasGoalies = false;
    let liveCount = 0;
    let finalCount = 0;

    for (const row of activeRows) {
      fpts += row.fpts;
      if (row.live) liveCount += 1;
      if (row.finished) finalCount += 1;
      const st = row.item.skaterTonight;
      if (st) {
        goals += st.goals;
        assists += st.assists;
        points += st.points;
        ppp += st.ppp;
        sog += st.sog;
        hits += st.hits;
        blocks += st.blockedShots;
      }
      const gt = row.item.goalieTonight;
      if (gt) {
        hasGoalies = true;
        saves += gt.saves;
        shotsAgainst += gt.shotsAgainst;
      }
    }

    return {
      fpts: Math.round(fpts * 10) / 10,
      goals,
      assists,
      points,
      ppp,
      sog,
      hits,
      blocks,
      saves,
      shotsAgainst,
      hasGoalies,
      liveCount,
      finalCount,
    };
  }, [activeRows]);

  const visibleRows = useMemo(() => {
    return activeRows.filter((r) => {
      if (filter === "live") return r.live;
      if (filter === "final") return r.finished;
      return true;
    });
  }, [activeRows, filter]);

  if (effectiveWatchlist.length === 0 && !syncing) {
    return (
      <Card className="flex flex-1 flex-col items-center justify-center gap-2 p-10 text-center">
        <Star className="size-8 text-amber-400" />
        <div className="text-base font-bold text-foreground">
          No Roster or Watched Players Yet
        </div>
        <p className="max-w-md text-sm text-muted-foreground">
          Sync your ESPN league or star players on the main site under{" "}
          <span className="font-semibold text-foreground">/fantasy</span>, and
          only your players in action tonight will appear here.
        </p>
      </Card>
    );
  }

  if (isLoading || (effectiveWatchlist.length === 0 && syncing)) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-28 w-full rounded-xl" />
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 2xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-40 w-full rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (activeRows.length === 0 && benchActiveCount === 0) {
    return (
      <Card className="flex flex-1 flex-col items-center justify-center gap-2 p-10 text-center">
        <Trophy className="size-8 text-muted-foreground" />
        <div className="text-base font-bold text-foreground">
          Off-Night for Your Roster
        </div>
        <p className="max-w-md text-sm text-muted-foreground">
          None of your {effectiveWatchlist.length} rostered/watched players have a game
          scheduled tonight.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {/* At-a-Glance Team Performance Hero Banner */}
      <Card className="overflow-hidden">
        <div className="h-1 w-full bg-primary" />
        <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary" className="gap-1.5 px-2.5 py-1 text-sm font-extrabold">
                <Trophy className="size-4 text-amber-500" />
                {effectiveProfile?.leagueName ?? "Standard Fantasy Scoring"}
              </Badge>
              {(effectiveProfile?.rank != null ||
                effectiveProfile?.seasonPoints != null) && (
                <Badge
                  variant="outline"
                  className="px-2.5 py-1 text-xs font-bold tabular-nums"
                >
                  {effectiveProfile.rank != null
                    ? `#${effectiveProfile.rank}${effectiveProfile.teamCount ? ` of ${effectiveProfile.teamCount}` : ""}`
                    : ""}
                  {effectiveProfile.rank != null &&
                  effectiveProfile.seasonPoints != null
                    ? " • "
                    : ""}
                  {effectiveProfile.seasonPoints != null
                    ? `${effectiveProfile.seasonPoints.toFixed(1)} Season PTS`
                    : ""}
                </Badge>
              )}
              <span className="text-sm font-semibold text-muted-foreground tabular-nums">
                {activeRows.length} {includeBench ? "Playing" : "Starters"} Tonight
                {totals.liveCount > 0 ? ` • ${totals.liveCount} Live` : ""}
                {totals.finalCount > 0 ? ` • ${totals.finalCount} Final` : ""}
              </span>
            </div>

            {/* Team Tonight Totals Strip */}
            <div className="flex flex-wrap items-center gap-2.5 pt-0.5 text-sm">
              {[
                { label: "G", val: totals.goals },
                { label: "A", val: totals.assists },
                { label: "P", val: totals.points },
                { label: "PPP", val: totals.ppp },
                { label: "SOG", val: totals.sog },
                { label: "HIT", val: totals.hits },
                { label: "BLK", val: totals.blocks },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="inline-flex items-baseline gap-1.5 rounded-lg border border-border bg-muted/35 px-2.5 py-1.5 tabular-nums"
                >
                  <span className="text-xs font-bold text-muted-foreground">
                    {stat.label}
                  </span>
                  <span className="text-base font-black text-foreground">
                    {stat.val}
                  </span>
                </div>
              ))}
              {totals.hasGoalies && (
                <div className="inline-flex items-baseline gap-1.5 rounded-lg border border-border bg-muted/35 px-2.5 py-1.5 tabular-nums">
                  <span className="text-xs font-bold text-muted-foreground">
                    SV/SA
                  </span>
                  <span className="text-base font-black text-foreground">
                    {totals.saves}/{totals.shotsAgainst}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {benchActiveCount > 0 && (
              <Button
                type="button"
                variant={includeBench ? "secondary" : "outline"}
                onClick={() => setIncludeBench((prev) => !prev)}
                className="h-10 touch-manipulation px-3.5 text-sm font-semibold"
              >
                {includeBench ? "Starters Only" : `+${benchActiveCount} Bench`}
              </Button>
            )}

            <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/40 p-1">
              {(
                [
                  { id: "all", label: "All Active" },
                  { id: "live", label: "Live" },
                  { id: "final", label: "Final" },
                ] as const
              ).map((opt) => (
                <Button
                  key={opt.id}
                  type="button"
                  variant={filter === opt.id ? "secondary" : "ghost"}
                  onClick={() => setFilter(opt.id)}
                  className="h-10 touch-manipulation px-3.5 text-sm font-semibold"
                >
                  {opt.label}
                </Button>
              ))}
            </div>

            <div className="rounded-xl border border-primary/30 bg-primary/10 px-4 py-2 text-right">
              <div className="text-[0.625rem] font-bold uppercase tracking-wider text-primary">
                Tonight Total
              </div>
              <div className="text-3xl font-black leading-none tracking-tight tabular-nums text-primary sm:text-4xl">
                {totals.fpts.toFixed(1)}{" "}
                <span className="text-xs font-bold uppercase">FPTS</span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Active Tonight Player Cards Grid */}
      {visibleRows.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          No active players match this filter right now.
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 2xl:grid-cols-3">
          {visibleRows.map(({ item, fpts, live, finished, upcoming }) => {
            const g = item.game!;
            const teamColor = item.teamAbbrev
              ? getTeamBarColor(item.teamAbbrev, isDark, "#2563eb")
              : "#2563eb";
            const st = item.skaterTonight;
            const gt = item.goalieTonight;

            const statChips: { label: string; value: string | number; highlight?: boolean }[] = [];
            if (st) {
              const allSkaterChips: Record<string, { label: string; value: number; highlight?: boolean }> = {
                goals: { label: "G", value: st.goals, highlight: st.goals > 0 },
                assists: { label: "A", value: st.assists, highlight: st.assists > 0 },
                points: { label: "P", value: st.points, highlight: st.points > 0 },
                ppp: { label: "PPP", value: st.ppp, highlight: st.ppp > 0 },
                shg: { label: "SHG", value: st.shg, highlight: st.shg > 0 },
                gwg: { label: "GWG", value: st.gwg, highlight: st.gwg > 0 },
                sog: { label: "SOG", value: st.sog },
                hits: { label: "HIT", value: st.hits },
                blockedShots: { label: "BLK", value: st.blockedShots },
                plusMinus: { label: "+/-", value: st.plusMinus },
                pim: { label: "PIM", value: st.pim },
              };
              const pickedKeys =
                effectiveCategories.length > 0
                  ? effectiveCategories.slice(0, 6)
                  : (["goals", "assists", "ppp", "sog", "hits", "blockedShots"] as const);
              for (const k of pickedKeys) {
                const entry = allSkaterChips[k];
                if (entry) statChips.push(entry);
              }
            } else if (gt) {
              statChips.push(
                { label: "SV/SA", value: `${gt.saves}/${gt.shotsAgainst}` },
                { label: "SV%", value: formatSavePct(gt.savePctg), highlight: (gt.savePctg ?? 0) >= 0.92 },
                { label: "GA", value: gt.goalsAgainst }
              );
              if (gt.decision) {
                statChips.push({
                  label: "DEC",
                  value: gt.decision,
                  highlight: gt.decision.toUpperCase() === "W",
                });
              }
            }

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectGameId(g.gameId)}
                style={
                  isDark
                    ? {
                        backgroundImage: `linear-gradient(100deg, ${teamColor}2e 0%, ${teamColor}10 42%, transparent 78%)`,
                      }
                    : undefined
                }
                className="flex w-full touch-manipulation flex-col overflow-hidden rounded-xl border border-border bg-card text-left shadow-xs transition-transform active:scale-[0.985] hover:border-primary/50"
              >
                <div
                  className="h-1.5 w-full"
                  style={{ backgroundColor: teamColor }}
                />

                <div className="flex items-center justify-between gap-3 p-4">
                  <div className="flex min-w-0 items-center gap-3.5">
                    <Avatar
                      className="size-14 shrink-0 border-2"
                      style={{
                        borderColor: teamColor,
                        boxShadow: `0 0 0 2px ${teamColor}30`,
                      }}
                    >
                      <AvatarImage
                        src={item.headshot ?? undefined}
                        alt={item.name}
                        className="object-cover"
                      />
                      <AvatarFallback>{item.teamAbbrev ?? "NHL"}</AvatarFallback>
                    </Avatar>

                    <div className="min-w-0">
                      <div className="truncate text-lg font-black tracking-tight text-foreground">
                        {item.name}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                        {item.teamAbbrev && (
                          <TeamLogoBadge abbrev={item.teamAbbrev} size="sm" />
                        )}
                        <span className="font-bold text-foreground/90">
                          {item.position}
                        </span>
                        {(() => {
                          const slot = slotById.get(item.id);
                          const isBenchSlot =
                            slot?.slotGroup === "bench" ||
                            slot?.slotGroup === "ir";
                          if (!isBenchSlot) return null;
                          return (
                            <Badge
                              variant="outline"
                              className="px-1.5 py-0 text-[0.625rem] font-extrabold uppercase text-amber-500 border-amber-500/40"
                            >
                              {slot?.lineupSlot ?? "BE"}
                            </Badge>
                          );
                        })()}
                        <span className="font-medium">
                          {g.isHome ? "vs" : "@"} {g.opponentAbbrev}
                        </span>
                        {live ? (
                          <Badge
                            variant="live-solid"
                            className="gap-1.5 px-2 py-0.5 text-xs font-bold"
                          >
                            <span className="size-1.5 rounded-full bg-white animate-pulse" />
                            {g.statusLabel}
                          </Badge>
                        ) : finished ? (
                          <Badge
                            variant="secondary"
                            className="px-2 py-0.5 text-xs font-bold"
                          >
                            {g.statusLabel}
                          </Badge>
                        ) : g.startTimeUTC ? (
                          <Badge
                            variant="outline"
                            className="px-2 py-0.5 text-xs font-bold tabular-nums"
                          >
                            <LocalDateTime
                              iso={g.startTimeUTC}
                              options={TIME_OPTIONS}
                              fallback={g.statusLabel}
                            />
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {/* Live Fantasy Points Pill */}
                  <div className="shrink-0 rounded-xl border border-border/80 bg-background/75 px-3.5 py-2 text-right backdrop-blur-xs">
                    <div
                      className={cn(
                        "text-2xl font-black leading-none tabular-nums",
                        fpts > 0
                          ? "text-primary"
                          : fpts < 0
                            ? "text-destructive"
                            : "text-foreground"
                      )}
                    >
                      {upcoming ? "–" : fpts.toFixed(1)}
                    </div>
                    <div className="mt-1 text-[0.6875rem] font-bold uppercase tracking-wider text-muted-foreground">
                      FPTS
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Stat Chip Strip */}
                <div className="flex flex-wrap items-center gap-2 px-4 py-3">
                  {upcoming || statChips.length === 0 ? (
                    <span className="text-sm font-medium text-muted-foreground">
                      {upcoming
                        ? "Projected active tonight • Tap for matchup preview"
                        : "Waiting for live boxscore stats"}
                    </span>
                  ) : (
                    statChips.map((chip) => (
                      <div
                        key={chip.label}
                        className={cn(
                          "inline-flex items-baseline gap-1.5 rounded-lg border px-2.5 py-1.5 tabular-nums",
                          chip.highlight
                            ? "border-primary/50 bg-primary/15 text-foreground"
                            : "border-border/80 bg-muted/35 text-foreground"
                        )}
                      >
                        <span className="text-xs font-bold text-muted-foreground">
                          {chip.label}
                        </span>
                        <span className="text-base font-black">{chip.value}</span>
                      </div>
                    ))
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
