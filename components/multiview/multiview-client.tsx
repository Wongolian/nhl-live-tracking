"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import useSWR from "swr";
import {
  ArrowUpRight,
  Columns2,
  Flame,
  Grid2x2,
  Pin,
  PinOff,
  Radio,
  Tv,
  X,
} from "lucide-react";
import { GoalClipDialog } from "@/components/game/goal-clip-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { gameDetailsKey, scoresKey } from "@/lib/cacheKeys";
import { useFavoriteTeam } from "@/lib/favorites";
import { jsonFetcher } from "@/lib/fetcher";
import {
  getGoalScorerName,
  getGoalTeamAbbrev,
  getLiveSituationBadge,
} from "@/lib/game-helpers";
import {
  getGameSortPriority,
  getGameStatusLabel,
  isGameFinished,
  isGameLive,
  isGameUpcoming,
} from "@/lib/gameStatus";
import type {
  NhlGameDetailsPayload,
  NhlGoal,
  NhlScoreboardGame,
  NhlScoreboardResponse,
} from "@/lib/nhl";
import {
  getTeamBarColor,
  getTeamLogoUrl,
  getTeamPrimaryColor,
} from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";

const MAX_PINNED = 4;

const START_TIME_OPTIONS: Intl.DateTimeFormatOptions = {
  hour: "numeric",
  minute: "2-digit",
};

function parseNumericStat(val: number | string | undefined): number {
  if (typeof val === "number") return val;
  if (typeof val === "string") {
    const num = Number.parseFloat(val.replace("%", ""));
    return Number.isNaN(num) ? 0 : num;
  }
  return 0;
}

function MultiViewGameTile({
  game,
  isDark,
  onUnpin,
}: {
  game: NhlScoreboardGame;
  isDark: boolean;
  onUnpin: (id: number) => void;
}) {
  const live = isGameLive(game.gameState);
  const upcoming = isGameUpcoming(game);
  const finished = isGameFinished(game.gameState);

  const { data } = useSWR<NhlGameDetailsPayload>(
    !upcoming ? gameDetailsKey(game.id) : null,
    jsonFetcher,
    {
      refreshInterval: live ? 15000 : 0,
      revalidateOnFocus: false,
      dedupingInterval: 5000,
    }
  );

  const landing = data?.landing ?? null;
  const boxscore = data?.boxscore ?? null;
  const rightRail = data?.rightRail ?? null;

  const away = boxscore?.awayTeam ?? landing?.awayTeam ?? game.awayTeam;
  const home = boxscore?.homeTeam ?? landing?.homeTeam ?? game.homeTeam;
  const awayLogo =
    getTeamLogoUrl(away.abbrev, isDark ? "dark" : "light") || away.logo;
  const homeLogo =
    getTeamLogoUrl(home.abbrev, isDark ? "dark" : "light") || home.logo;
  const awayColor = getTeamBarColor(away.abbrev, isDark, "#2563eb");
  const homeColor = getTeamBarColor(home.abbrev, isDark, "#dc2626");

  const statusLabel = getGameStatusLabel(landing ?? boxscore ?? game) ?? "";
  const situationBadge = getLiveSituationBadge(game);

  const linescorePeriods =
    rightRail?.linescore?.byPeriod ?? landing?.summary?.linescore?.byPeriod ?? [];

  const statRows = useMemo(() => {
    const raw = rightRail?.teamGameStats ?? [];
    const wanted = new Set(["sog", "faceoffWinningPctg", "hits", "blockedShots"]);
    const labels: Record<string, string> = {
      sog: "Shots",
      faceoffWinningPctg: "FO%",
      hits: "Hits",
      blockedShots: "Blocks",
    };
    const rows = raw
      .filter((s) => wanted.has(s.category))
      .map((s) => {
        const aVal = parseNumericStat(s.awayValue);
        const hVal = parseNumericStat(s.homeValue);
        const isPct = s.category === "faceoffWinningPctg";
        return {
          key: s.category,
          label: labels[s.category] ?? s.category,
          aNum: aVal,
          hNum: hVal,
          aText: isPct
            ? `${(aVal <= 1 ? aVal * 100 : aVal).toFixed(0)}%`
            : String(s.awayValue ?? 0),
          hText: isPct
            ? `${(hVal <= 1 ? hVal * 100 : hVal).toFixed(0)}%`
            : String(s.homeValue ?? 0),
        };
      });

    if (rows.length === 0 && (away.sog != null || home.sog != null)) {
      rows.push({
        key: "sog",
        label: "Shots",
        aNum: away.sog ?? 0,
        hNum: home.sog ?? 0,
        aText: String(away.sog ?? 0),
        hText: String(home.sog ?? 0),
      });
    }
    return rows;
  }, [rightRail?.teamGameStats, away.sog, home.sog]);

  const recentGoals = useMemo(() => {
    const fromLanding =
      landing?.summary?.scoring?.flatMap((p) =>
        (p.goals ?? []).map((g) => ({
          ...g,
          periodDescriptor: g.periodDescriptor ?? p.periodDescriptor,
        }))
      ) ?? [];
    const list = fromLanding.length > 0 ? fromLanding : (game.goals ?? []);
    return [...list].reverse().slice(0, 3);
  }, [landing?.summary?.scoring, game.goals]);

  const awayLeading = (away.score ?? 0) > (home.score ?? 0);
  const homeLeading = (home.score ?? 0) > (away.score ?? 0);

  return (
    <Card className="flex flex-col overflow-hidden">
      {/* Top Bar: Status + Situation + Controls */}
      <div
        className="flex items-center justify-between gap-2 border-b border-border px-3.5 py-2"
        style={{
          backgroundImage: `linear-gradient(90deg, ${awayColor}16 0%, transparent 45%, ${homeColor}16 100%)`,
        }}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          {live ? (
            <Badge variant="live-solid" className="gap-1 px-1.5 text-[10px]">
              <span className="size-1.5 rounded-full bg-white animate-pulse" />
              {statusLabel}
            </Badge>
          ) : upcoming && game.startTimeUTC ? (
            <Badge variant="outline" className="px-1.5 text-[10px] tabular-nums">
              <LocalDateTime
                iso={game.startTimeUTC}
                options={START_TIME_OPTIONS}
                fallback={statusLabel}
              />
            </Badge>
          ) : (
            <Badge variant="secondary" className="px-1.5 text-[10px]">
              {statusLabel}
            </Badge>
          )}

          {situationBadge && (
            <Badge
              variant="warning"
              className="px-1.5 text-[10px] font-bold uppercase"
            >
              {situationBadge}
            </Badge>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <Button
            asChild
            variant="ghost"
            size="xs"
            className="h-6 gap-1 px-2 text-[11px]"
          >
            <Link href={`/game/${game.id}`}>
              Center
              <ArrowUpRight className="size-3" />
            </Link>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={`Unpin ${away.abbrev} at ${home.abbrev}`}
            onClick={() => onUnpin(game.id)}
            className="size-6 text-muted-foreground hover:text-foreground"
          >
            <X className="size-3.5" />
          </Button>
        </div>
      </div>

      {/* Main Matchup Scoreboard */}
      <CardContent className="flex flex-1 flex-col gap-3.5 p-3.5">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          {/* Away Team */}
          <Link
            href={`/teams/${away.abbrev}`}
            className={cn(
              "group flex items-center gap-2.5",
              finished && homeLeading && "opacity-60"
            )}
          >
            {awayLogo && (
              <Image
                src={awayLogo}
                alt={away.abbrev}
                width={34}
                height={34}
                unoptimized
                className="size-8 shrink-0 object-contain sm:size-9"
              />
            )}
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-foreground group-hover:text-primary">
                {away.abbrev}
              </div>
              <div className="text-[11px] text-muted-foreground tabular-nums">
                {upcoming ? (away.record ?? "Away") : `SOG ${away.sog ?? 0}`}
              </div>
            </div>
          </Link>

          {/* Score Center */}
          <div className="flex items-center gap-2 text-2xl font-extrabold tracking-tight tabular-nums sm:text-3xl">
            <span
              className={cn(
                awayLeading || !finished
                  ? "text-foreground"
                  : "text-muted-foreground"
              )}
            >
              {upcoming ? "–" : (away.score ?? 0)}
            </span>
            <span className="text-base font-normal text-muted-foreground">:</span>
            <span
              className={cn(
                homeLeading || !finished
                  ? "text-foreground"
                  : "text-muted-foreground"
              )}
            >
              {upcoming ? "–" : (home.score ?? 0)}
            </span>
          </div>

          {/* Home Team */}
          <Link
            href={`/teams/${home.abbrev}`}
            className={cn(
              "group flex items-center justify-end gap-2.5 text-right",
              finished && awayLeading && "opacity-60"
            )}
          >
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-foreground group-hover:text-primary">
                {home.abbrev}
              </div>
              <div className="text-[11px] text-muted-foreground tabular-nums">
                {upcoming ? (home.record ?? "Home") : `SOG ${home.sog ?? 0}`}
              </div>
            </div>
            {homeLogo && (
              <Image
                src={homeLogo}
                alt={home.abbrev}
                width={34}
                height={34}
                unoptimized
                className="size-8 shrink-0 object-contain sm:size-9"
              />
            )}
          </Link>
        </div>

        {/* Compact Period Linescore */}
        {!upcoming && linescorePeriods.length > 0 && (
          <div className="overflow-x-auto rounded-lg border border-border/60 bg-muted/25 px-2.5 py-1.5 text-[11px] tabular-nums">
            <div className="grid grid-cols-[44px_repeat(auto-fit,minmax(24px,1fr))] items-center gap-1 text-center">
              <span className="text-left font-medium text-muted-foreground">
                Team
              </span>
              {linescorePeriods.map((p, i) => (
                <span key={i} className="font-medium text-muted-foreground">
                  {p.periodDescriptor?.periodType === "OT"
                    ? "OT"
                    : p.periodDescriptor?.periodType === "SO"
                      ? "SO"
                      : `P${p.periodDescriptor?.number ?? i + 1}`}
                </span>
              ))}
              <span className="font-bold text-foreground">T</span>

              <span className="text-left font-bold text-foreground">
                {away.abbrev}
              </span>
              {linescorePeriods.map((p, i) => (
                <span key={`a-${i}`} className="text-foreground">
                  {p.away ?? 0}
                </span>
              ))}
              <span className="font-bold text-foreground">{away.score ?? 0}</span>

              <span className="text-left font-bold text-foreground">
                {home.abbrev}
              </span>
              {linescorePeriods.map((p, i) => (
                <span key={`h-${i}`} className="text-foreground">
                  {p.home ?? 0}
                </span>
              ))}
              <span className="font-bold text-foreground">{home.score ?? 0}</span>
            </div>
          </div>
        )}

        {/* Compact Stat Tug-of-War Bars */}
        {!upcoming && statRows.length > 0 && (
          <div className="space-y-1.5">
            {statRows.map((row) => {
              const total = row.aNum + row.hNum;
              const aPct = total > 0 ? Math.round((row.aNum / total) * 100) : 50;
              return (
                <div key={row.key} className="space-y-0.5 text-[11px]">
                  <div className="flex items-center justify-between tabular-nums">
                    <span className="font-semibold text-foreground">
                      {row.aText}
                    </span>
                    <span className="text-[10px] font-medium text-muted-foreground">
                      {row.label}
                    </span>
                    <span className="font-semibold text-foreground">
                      {row.hText}
                    </span>
                  </div>
                  <div className="flex h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      style={{ width: `${aPct}%`, backgroundColor: awayColor }}
                      className="h-full transition-all duration-300"
                    />
                    <div
                      style={{
                        width: `${100 - aPct}%`,
                        backgroundColor: homeColor,
                      }}
                      className="h-full transition-all duration-300"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Recent Goals */}
        {!upcoming ? (
          <div className="mt-auto space-y-1.5 border-t border-border/60 pt-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Latest Scoring
            </div>
            {recentGoals.length === 0 ? (
              <p className="text-xs text-muted-foreground">No goals yet.</p>
            ) : (
              <div className="space-y-1">
                {recentGoals.map((g, idx) => {
                  const tAbbr = getGoalTeamAbbrev(g);
                  const scorer = getGoalScorerName(g) ?? "Goal";
                  const pNum = g.periodDescriptor?.number ?? g.period ?? 1;
                  const pLabel =
                    g.periodDescriptor?.periodType === "OT"
                      ? "OT"
                      : g.periodDescriptor?.periodType === "SO"
                        ? "SO"
                        : `P${pNum}`;
                  return (
                    <div
                      key={g.eventId ?? idx}
                      className="flex items-center justify-between gap-2 rounded-md bg-muted/40 px-2 py-1 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span
                          className="size-2 shrink-0 rounded-full"
                          style={{
                            backgroundColor: getTeamPrimaryColor(tAbbr),
                          }}
                        />
                        <span className="font-bold text-foreground">
                          {tAbbr}
                        </span>
                        <span className="truncate text-foreground">
                          {scorer}
                        </span>
                        <span className="shrink-0 text-[10px] text-muted-foreground tabular-nums">
                          {pLabel} {g.timeInPeriod ?? ""}
                        </span>
                      </div>
                      <GoalClipDialog goal={g} variant="circle" />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="mt-auto flex items-center justify-between border-t border-border/60 pt-2.5 text-xs text-muted-foreground">
            <span>{game.venue?.default ?? "Scheduled matchup"}</span>
            <Link
              href={`/game/${game.id}`}
              className="font-semibold text-primary hover:underline"
            >
              Preview →
            </Link>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface LeagueGoalItem {
  key: string;
  game: NhlScoreboardGame;
  goal: NhlGoal;
  teamAbbrev: string;
  scorer: string;
  periodLabel: string;
  sortWeight: number;
}

export function MultiViewClient() {
  const isDark = useIsDarkTheme();
  const favoriteTeam = useFavoriteTeam();
  const [manualPins, setManualPins] = useState<number[] | null>(null);
  const [layout, setLayout] = useState<"2x2" | "2col">("2x2");
  const [feedScope, setFeedScope] = useState<"all" | "pinned">("all");

  const { data, isLoading } = useSWR<NhlScoreboardResponse>(
    scoresKey(null),
    jsonFetcher,
    {
      refreshInterval: (latest) => {
        const hasLive = (latest?.games ?? []).some((g) =>
          isGameLive(g.gameState)
        );
        return hasLive ? 15000 : 60000;
      },
      revalidateOnFocus: true,
    }
  );

  const sortedGames = useMemo(() => {
    const games = data?.games ?? [];
    return [...games].sort((a, b) => {
      const favA =
        favoriteTeam &&
        (a.awayTeam.abbrev === favoriteTeam ||
          a.homeTeam.abbrev === favoriteTeam)
          ? 0
          : 1;
      const favB =
        favoriteTeam &&
        (b.awayTeam.abbrev === favoriteTeam ||
          b.homeTeam.abbrev === favoriteTeam)
          ? 0
          : 1;
      if (favA !== favB) return favA - favB;

      const prio =
        getGameSortPriority(a.gameState) - getGameSortPriority(b.gameState);
      if (prio !== 0) return prio;
      return a.id - b.id;
    });
  }, [data?.games, favoriteTeam]);

  // Default to the first 4 live / top games on today's slate until the user customizes pins
  const activePinnedIds = useMemo(() => {
    const validIds = new Set(sortedGames.map((g) => g.id));
    if (manualPins !== null) {
      return manualPins.filter((id) => validIds.has(id));
    }
    return sortedGames.slice(0, MAX_PINNED).map((g) => g.id);
  }, [manualPins, sortedGames]);

  const pinnedSet = useMemo(() => new Set(activePinnedIds), [activePinnedIds]);
  const pinnedGames = useMemo(
    () =>
      activePinnedIds
        .map((id) => sortedGames.find((g) => g.id === id))
        .filter((g): g is NhlScoreboardGame => Boolean(g)),
    [activePinnedIds, sortedGames]
  );

  const togglePin = (gameId: number) => {
    const current = activePinnedIds;
    if (current.includes(gameId)) {
      setManualPins(current.filter((id) => id !== gameId));
    } else if (current.length < MAX_PINNED) {
      setManualPins([...current, gameId]);
    } else {
      // Replace oldest pinned tile if already at max 4
      setManualPins([...current.slice(1), gameId]);
    }
  };

  // Unified League-Wide Goal Feed across all games on the slate
  const leagueGoals = useMemo<LeagueGoalItem[]>(() => {
    const items: LeagueGoalItem[] = [];
    for (const game of sortedGames) {
      if (feedScope === "pinned" && !pinnedSet.has(game.id)) continue;
      const liveBonus = isGameLive(game.gameState) ? 1_000_000 : 0;
      (game.goals ?? []).forEach((goal, idx) => {
        const pNum = goal.periodDescriptor?.number ?? goal.period ?? 1;
        const pType = goal.periodDescriptor?.periodType;
        const periodLabel =
          pType === "OT"
            ? "OT"
            : pType === "SO"
              ? "SO"
              : pNum === 1
                ? "1st"
                : pNum === 2
                  ? "2nd"
                  : pNum === 3
                    ? "3rd"
                    : `P${pNum}`;
        items.push({
          key: `${game.id}-${goal.eventId ?? idx}`,
          game,
          goal,
          teamAbbrev: getGoalTeamAbbrev(goal),
          scorer: getGoalScorerName(goal) ?? "Goal",
          periodLabel,
          sortWeight: liveBonus + pNum * 2000 + idx * 100,
        });
      });
    }
    return items.sort((a, b) => b.sortWeight - a.sortWeight).slice(0, 30);
  }, [sortedGames, feedScope, pinnedSet]);

  const liveCount = sortedGames.filter((g) => isGameLive(g.gameState)).length;

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-5 px-3 sm:px-5 lg:px-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Tv className="size-5 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Multi-Game Command Center
            </h1>
            {liveCount > 0 && (
              <Badge variant="live-solid" className="gap-1">
                <Radio className="size-3 animate-pulse" />
                {liveCount} Live
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            Pin up to {MAX_PINNED} games side by side with live clocks, shot
            momentum, and a league-wide scoring ticker.
          </p>
        </div>

        <div className="flex items-center gap-1.5 self-start sm:self-auto">
          <div className="hidden items-center rounded-lg border border-border bg-muted/50 p-0.5 sm:inline-flex">
            <Button
              type="button"
              size="xs"
              variant={layout === "2x2" ? "secondary" : "ghost"}
              onClick={() => setLayout("2x2")}
              className="gap-1"
            >
              <Grid2x2 className="size-3.5" />
              Quad
            </Button>
            <Button
              type="button"
              size="xs"
              variant={layout === "2col" ? "secondary" : "ghost"}
              onClick={() => setLayout("2col")}
              className="gap-1"
            >
              <Columns2 className="size-3.5" />
              Wide
            </Button>
          </div>

          {manualPins !== null && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => setManualPins(null)}
            >
              Auto-pick top 4
            </Button>
          )}
        </div>
      </div>

      {/* Slate Selector Strip */}
      <Card className="p-2.5">
        <div className="mb-1.5 flex items-center justify-between px-1 text-[11px] font-medium text-muted-foreground">
          <span>
            Today&apos;s Slate — click any matchup to pin ({activePinnedIds.length}
            /{MAX_PINNED})
          </span>
          {activePinnedIds.length > 0 && (
            <button
              type="button"
              onClick={() => setManualPins([])}
              className="cursor-pointer text-xs text-muted-foreground hover:text-foreground"
            >
              Clear all
            </button>
          )}
        </div>

        {isLoading && sortedGames.length === 0 ? (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-9 w-36 shrink-0 rounded-lg" />
            ))}
          </div>
        ) : sortedGames.length === 0 ? (
          <p className="px-1 py-2 text-xs text-muted-foreground">
            No NHL games scheduled today.
          </p>
        ) : (
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {sortedGames.map((g) => {
              const pinned = pinnedSet.has(g.id);
              const live = isGameLive(g.gameState);
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => togglePin(g.id)}
                  className={cn(
                    "inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors",
                    pinned
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
                  )}
                >
                  {live && (
                    <span className="size-1.5 rounded-full bg-live animate-pulse" />
                  )}
                  <span className="tabular-nums">
                    {g.awayTeam.abbrev}{" "}
                    {g.awayTeam.score != null ? g.awayTeam.score : ""}–
                    {g.homeTeam.score != null ? g.homeTeam.score : ""}{" "}
                    {g.homeTeam.abbrev}
                  </span>
                  {pinned ? (
                    <PinOff className="size-3 text-primary" />
                  ) : (
                    <Pin className="size-3 opacity-60" />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </Card>

      {/* Main Split: Pinned Wall + Unified League Goal Ticker */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* Pinned Games Grid */}
        <div>
          {pinnedGames.length === 0 ? (
            <Card className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <Tv className="size-8 text-muted-foreground/50" />
              <div className="space-y-1">
                <div className="text-sm font-semibold text-foreground">
                  No games pinned yet
                </div>
                <p className="text-xs text-muted-foreground">
                  Pick up to {MAX_PINNED} games from the slate bar above to
                  monitor them simultaneously.
                </p>
              </div>
              {sortedGames.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setManualPins(null)}
                >
                  Load Top {Math.min(MAX_PINNED, sortedGames.length)} Games
                </Button>
              )}
            </Card>
          ) : (
            <div
              className={cn(
                "grid gap-4",
                layout === "2col"
                  ? "grid-cols-1"
                  : pinnedGames.length === 1
                    ? "grid-cols-1"
                    : "grid-cols-1 md:grid-cols-2"
              )}
            >
              {pinnedGames.map((game) => (
                <MultiViewGameTile
                  key={game.id}
                  game={game}
                  isDark={isDark}
                  onUnpin={togglePin}
                />
              ))}
            </div>
          )}
        </div>

        {/* Unified League-Wide Scoring Feed */}
        <Card className="flex h-fit flex-col xl:sticky xl:top-28">
          <CardHeader className="flex-row items-center justify-between gap-2 pb-3">
            <CardTitle className="flex items-center gap-1.5 text-sm font-bold">
              <Flame className="size-4 text-primary" />
              League Scoring Feed
            </CardTitle>
            <div className="inline-flex rounded-md border border-border bg-muted/50 p-0.5 text-[10px]">
              <button
                type="button"
                onClick={() => setFeedScope("all")}
                className={cn(
                  "cursor-pointer rounded px-2 py-0.5 font-semibold",
                  feedScope === "all"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground"
                )}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setFeedScope("pinned")}
                className={cn(
                  "cursor-pointer rounded px-2 py-0.5 font-semibold",
                  feedScope === "pinned"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground"
                )}
              >
                Pinned
              </button>
            </div>
          </CardHeader>

          <Separator />

          <CardContent className="max-h-[68vh] space-y-2 overflow-y-auto p-3">
            {leagueGoals.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                No goals logged yet for{" "}
                {feedScope === "pinned" ? "pinned games" : "today's slate"}.
              </p>
            ) : (
              leagueGoals.map((item) => {
                const accent = getTeamPrimaryColor(item.teamAbbrev, "#2563eb");
                const logo = getTeamLogoUrl(
                  item.teamAbbrev,
                  isDark ? "dark" : "light"
                );
                return (
                  <div
                    key={item.key}
                    style={{ borderLeftColor: accent }}
                    className="rounded-lg border border-border border-l-3 bg-card p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        {logo && (
                          <Image
                            src={logo}
                            alt=""
                            width={16}
                            height={16}
                            unoptimized
                            className="size-4 shrink-0 object-contain"
                          />
                        )}
                        <span className="font-bold text-foreground">
                          {item.teamAbbrev}
                        </span>
                        <span className="truncate font-semibold text-foreground">
                          {item.scorer}
                        </span>
                      </div>
                      <span className="shrink-0 text-[10px] text-muted-foreground tabular-nums">
                        {item.periodLabel} {item.goal.timeInPeriod ?? ""}
                      </span>
                    </div>

                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
                      <span className="font-semibold text-foreground tabular-nums">
                        {item.game.awayTeam.abbrev}{" "}
                        {item.goal.awayScore ?? item.game.awayTeam.score ?? 0} –{" "}
                        {item.goal.homeScore ?? item.game.homeTeam.score ?? 0}{" "}
                        {item.game.homeTeam.abbrev}
                      </span>
                      <Link
                        href={`/game/${item.game.id}`}
                        className="font-medium text-primary hover:underline"
                      >
                        Game →
                      </Link>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
