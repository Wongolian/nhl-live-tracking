"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, Star } from "lucide-react";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { TeamLogoBadge } from "@/components/ui/team-logo-badge";
import { gameDetailsKey } from "@/lib/cacheKeys";
import { jsonFetcher } from "@/lib/fetcher";
import { formatSavePct } from "@/lib/formatters";
import {
  getBroadcastSummary,
  getLatestGoalSummary,
} from "@/lib/game-helpers";
import {
  getGameStatusLabel,
  isGameLive,
  isGameUpcoming,
} from "@/lib/gameStatus";
import type {
  NhlBoxscoreGoalie,
  NhlBoxscoreSkater,
  NhlGameDetailsPayload,
  NhlScoreboardGame,
} from "@/lib/nhl";
import { getDistinctTeamBarColors, getTeamByAbbrev } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";

const TICKER_SLIDE_MS = 4500;

const SLATE_TIME_OPTIONS: Intl.DateTimeFormatOptions = {
  hour: "numeric",
  minute: "2-digit",
};

interface TickerSlide {
  badge: string;
  items: string[];
}

function lastNameOnly(full?: string | null): string {
  if (!full) return "";
  const parts = full.trim().split(/\s+/);
  return parts.length > 1 ? parts.slice(1).join(" ") : parts[0];
}

function formatSkaterSnippet(s: NhlBoxscoreSkater): string {
  const name = lastNameOnly(s.name?.default);
  const g = s.goals ?? 0;
  const a = s.assists ?? 0;
  const sog = s.sog ?? 0;
  const parts: string[] = [];
  if (g > 0) parts.push(`${g}G`);
  if (a > 0) parts.push(`${a}A`);
  if (parts.length === 0) parts.push(`${sog} SOG`);
  return `${name}: ${parts.join(" ")}`;
}

function buildSkaterSlide(
  label: string,
  teamStats?: { forwards?: NhlBoxscoreSkater[]; defense?: NhlBoxscoreSkater[] }
): TickerSlide | null {
  const all = [...(teamStats?.forwards ?? []), ...(teamStats?.defense ?? [])];
  if (all.length === 0) return null;
  const top = [...all]
    .sort(
      (a, b) =>
        (b.points ?? 0) - (a.points ?? 0) ||
        (b.goals ?? 0) - (a.goals ?? 0) ||
        (b.sog ?? 0) - (a.sog ?? 0)
    )
    .slice(0, 3);
  return {
    badge: label,
    items: top.map(formatSkaterSnippet),
  };
}

function formatGoalieSnippet(abbrev: string, g: NhlBoxscoreGoalie): string {
  const name = lastNameOnly(g.name?.default);
  const saves =
    g.saves ?? Math.max(0, (g.shotsAgainst ?? 0) - (g.goalsAgainst ?? 0));
  const sa = g.shotsAgainst ?? 0;
  const svPct = formatSavePct(g.savePctg, sa);
  return `${abbrev} ${name}: ${saves}/${sa} (${svPct})`;
}

function buildGoaliesSlide(
  awayAbbrev: string,
  homeAbbrev: string,
  awayGoalies?: NhlBoxscoreGoalie[],
  homeGoalies?: NhlBoxscoreGoalie[]
): TickerSlide | null {
  const played = (list?: NhlBoxscoreGoalie[]) =>
    (list ?? []).filter(
      (g) => (g.shotsAgainst ?? 0) > 0 || (g.toi && g.toi !== "00:00")
    );
  const items = [
    ...played(awayGoalies).map((g) => formatGoalieSnippet(awayAbbrev, g)),
    ...played(homeGoalies).map((g) => formatGoalieSnippet(homeAbbrev, g)),
  ];
  if (items.length === 0) return null;
  return { badge: "GOALIES", items };
}

export function SpotlightBroadcastTicker({
  games,
  activeGameId,
  favoriteTeam,
  onSelectGame,
}: {
  games: NhlScoreboardGame[];
  activeGameId: number;
  favoriteTeam: string | null;
  onSelectGame: (gameId: number) => void;
}) {
  const isDark = useIsDarkTheme();
  const [tickerIdx, setTickerIdx] = useState(0);
  const [slideIdx, setSlideIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  const safeTickerIdx = games.length > 0 ? tickerIdx % games.length : 0;
  const tickerGame = games[safeTickerIdx] ?? games[0];
  const nextGame =
    games.length > 1 ? games[(safeTickerIdx + 1) % games.length] : null;
  const upcoming = tickerGame ? isGameUpcoming(tickerGame) : true;
  const live = tickerGame ? isGameLive(tickerGame) : false;

  const { data: details } = useSWR<NhlGameDetailsPayload>(
    tickerGame && !upcoming ? gameDetailsKey(tickerGame.id) : null,
    jsonFetcher,
    {
      revalidateOnFocus: false,
      dedupingInterval: 60000,
    }
  );

  const slides = useMemo<TickerSlide[]>(() => {
    if (!tickerGame) return [];
    const awayAbbrev = tickerGame.awayTeam.abbrev;
    const homeAbbrev = tickerGame.homeTeam.abbrev;
    const pStats = details?.boxscore?.playerByGameStats;
    const built: TickerSlide[] = [];

    if (!upcoming && pStats) {
      const awaySlide = buildSkaterSlide(awayAbbrev, pStats.awayTeam);
      const homeSlide = buildSkaterSlide(homeAbbrev, pStats.homeTeam);
      const goalieSlide = buildGoaliesSlide(
        awayAbbrev,
        homeAbbrev,
        pStats.awayTeam?.goalies,
        pStats.homeTeam?.goalies
      );
      if (awaySlide) built.push(awaySlide);
      if (homeSlide) built.push(homeSlide);
      if (goalieSlide) built.push(goalieSlide);
    }

    if (built.length === 0) {
      const lastGoal = getLatestGoalSummary(tickerGame.goals);
      const tv = getBroadcastSummary(tickerGame.tvBroadcasts);
      const awaySog = tickerGame.awayTeam.sog;
      const homeSog = tickerGame.homeTeam.sog;
      const fallbackText = lastGoal
        ? lastGoal
        : !upcoming && awaySog != null && homeSog != null
          ? `SOG: ${awayAbbrev} ${awaySog} – ${homeAbbrev} ${homeSog}`
          : tv
            ? `TV: ${tv}`
            : tickerGame.venue?.default || "NHL Matchup";
      built.push({
        badge: upcoming ? "INFO" : "STATS",
        items: [fallbackText],
      });
    }

    return built;
  }, [tickerGame, upcoming, details?.boxscore?.playerByGameStats]);

  const safeSlideIdx = slides.length > 0 ? slideIdx % slides.length : 0;
  const activeSlide = slides[safeSlideIdx];

  useEffect(() => {
    if (paused || games.length === 0) return;
    const id = window.setInterval(() => {
      setSlideIdx((prevSlide) => {
        const nextSlide = prevSlide + 1;
        if (nextSlide >= Math.max(1, slides.length)) {
          setTickerIdx((prevGame) => (prevGame + 1) % games.length);
          return 0;
        }
        return nextSlide;
      });
    }, TICKER_SLIDE_MS);
    return () => window.clearInterval(id);
  }, [paused, games.length, slides.length]);

  if (!tickerGame) return null;

  const awayCommon =
    tickerGame.awayTeam.commonName?.default ??
    getTeamByAbbrev(tickerGame.awayTeam.abbrev)?.commonName ??
    tickerGame.awayTeam.abbrev;
  const homeCommon =
    tickerGame.homeTeam.commonName?.default ??
    getTeamByAbbrev(tickerGame.homeTeam.abbrev)?.commonName ??
    tickerGame.homeTeam.abbrev;
  const awayScore = tickerGame.awayTeam.score ?? 0;
  const homeScore = tickerGame.homeTeam.score ?? 0;
  const finished = !live && !upcoming;
  const awayWon = finished && awayScore > homeScore;
  const homeWon = finished && homeScore > awayScore;
  const statusLabel = getGameStatusLabel(tickerGame) ?? "FINAL";
  const isFav =
    Boolean(favoriteTeam) &&
    (tickerGame.awayTeam.abbrev === favoriteTeam ||
      tickerGame.homeTeam.abbrev === favoriteTeam);
  const isViewing = tickerGame.id === activeGameId;

  const [awayColor, homeColor] = getDistinctTeamBarColors(
    tickerGame.awayTeam.abbrev,
    tickerGame.homeTeam.abbrev,
    isDark
  );

  const stepGame = (delta: number) => {
    setSlideIdx(0);
    setTickerIdx((prev) => (prev + delta + games.length) % games.length);
  };

  const nextUpcoming = nextGame ? isGameUpcoming(nextGame) : false;
  const nextLive = nextGame ? isGameLive(nextGame) : false;
  const nextStatus = nextGame ? (getGameStatusLabel(nextGame) ?? "FINAL") : "";

  return (
    <div
      className="relative flex h-25 shrink-0 items-center overflow-hidden rounded-xl border border-border bg-card shadow-xs"
      style={
        isDark
          ? {
              backgroundImage: `linear-gradient(90deg, ${awayColor}18 0%, transparent 28%, transparent 72%, ${homeColor}18 100%)`,
            }
          : undefined
      }
    >
      {/* Left / Right subtle vertical team accents */}
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-1"
        style={{ backgroundColor: awayColor }}
      />
      <span
        aria-hidden="true"
        className="absolute inset-y-0 right-0 w-1"
        style={{ backgroundColor: homeColor }}
      />

      {/* Left Broadcast Brand Anchor */}
      <div className="flex h-full shrink-0 flex-col items-center justify-center gap-0.5 border-r border-border bg-muted/45 px-3.5 pl-4">
        <span className="text-sm font-black tracking-wider text-foreground">
          NHL
        </span>
        {isFav ? (
          <Star className="size-3.5 fill-amber-400 text-amber-500" />
        ) : (
          <span className="text-[0.625rem] font-bold uppercase tracking-widest text-muted-foreground">
            LIVE
          </span>
        )}
      </div>

      {/* Main SportsCentre-Style 2-Line Animated Ticker */}
      <button
        type="button"
        onClick={() => onSelectGame(tickerGame.id)}
        title="Jump Spotlight to this game"
        className="flex h-full min-w-0 flex-1 cursor-pointer flex-col justify-center gap-1 px-4 py-1.5 text-left transition-colors hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        {/* Line 1: Matchup, Scores, Status, Slide Dots */}
        <div
          key={`hdr-${tickerGame.id}`}
          className="flex min-w-0 items-center justify-between gap-3 tabular-nums animate-in fade-in duration-200 motion-reduce:animate-none"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex min-w-0 items-center gap-2">
              <TeamLogoBadge abbrev={tickerGame.awayTeam.abbrev} size="sm" />
              <span
                className={cn(
                  "truncate text-base",
                  homeWon
                    ? "font-semibold text-muted-foreground"
                    : "font-extrabold text-foreground"
                )}
              >
                {awayCommon}
              </span>
              {!upcoming && (
                <span
                  className={cn(
                    "text-xl",
                    homeWon
                      ? "font-semibold text-muted-foreground"
                      : "font-black text-foreground"
                  )}
                >
                  {awayScore}
                </span>
              )}
            </span>

            <span className="text-sm text-border">|</span>

            <span className="inline-flex min-w-0 items-center gap-2">
              <TeamLogoBadge abbrev={tickerGame.homeTeam.abbrev} size="sm" />
              <span
                className={cn(
                  "truncate text-base",
                  awayWon
                    ? "font-semibold text-muted-foreground"
                    : "font-extrabold text-foreground"
                )}
              >
                {homeCommon}
              </span>
              {!upcoming && (
                <span
                  className={cn(
                    "text-xl",
                    awayWon
                      ? "font-semibold text-muted-foreground"
                      : "font-black text-foreground"
                  )}
                >
                  {homeScore}
                </span>
              )}
            </span>

            <span className="text-sm text-border">|</span>

            {live ? (
              <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-extrabold uppercase text-live">
                <span className="size-1.5 rounded-full bg-live animate-pulse" />
                {statusLabel}
              </span>
            ) : upcoming && tickerGame.startTimeUTC ? (
              <span className="shrink-0 text-xs font-bold text-muted-foreground">
                <LocalDateTime
                  iso={tickerGame.startTimeUTC}
                  options={SLATE_TIME_OPTIONS}
                  fallback={statusLabel}
                />
              </span>
            ) : (
              <span className="shrink-0 text-xs font-extrabold uppercase text-foreground/85">
                {statusLabel}
              </span>
            )}

            {isViewing && (
              <span className="hidden rounded bg-primary/15 px-1.5 py-0.5 text-[0.625rem] font-bold uppercase text-primary sm:inline">
                Viewing
              </span>
            )}
          </div>

          {slides.length > 1 && (
            <div
              aria-hidden="true"
              className="hidden shrink-0 items-center gap-1 sm:flex"
            >
              {slides.map((_, idx) => (
                <span
                  key={idx}
                  className={cn(
                    "h-1.5 rounded-full transition-all",
                    idx === safeSlideIdx
                      ? "w-4 bg-primary"
                      : "w-1.5 bg-muted-foreground/35"
                  )}
                />
              ))}
            </div>
          )}
        </div>

        {/* Line 2: Larger Animated Stat / Goalie Carousel */}
        {activeSlide && (
          <div
            key={`slide-${tickerGame.id}-${safeSlideIdx}`}
            className="flex min-w-0 items-center gap-2 overflow-hidden text-sm tabular-nums animate-in fade-in slide-in-from-bottom-1.5 duration-300 motion-reduce:animate-none"
          >
            <span className="shrink-0 rounded bg-primary/15 px-2 py-0.5 text-xs font-extrabold uppercase tracking-wide text-primary">
              {activeSlide.badge} ▸
            </span>
            <span className="truncate font-semibold text-foreground/95">
              {activeSlide.items.join("   •   ")}
            </span>
          </div>
        )}
      </button>

      {/* Up Next Preview Block (fills right-hand space meaningfully) */}
      {nextGame && (
        <button
          type="button"
          onClick={() => stepGame(1)}
          title="Advance ticker to next game"
          className="hidden h-full shrink-0 cursor-pointer flex-col justify-center gap-1 border-l border-border bg-muted/20 px-4 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring lg:flex"
        >
          <div className="flex items-center justify-between gap-3 text-[0.625rem] font-bold uppercase tracking-wider text-muted-foreground">
            <span>Up Next</span>
            {nextLive ? (
              <span className="inline-flex items-center gap-1 text-live">
                <span className="size-1.5 rounded-full bg-live animate-pulse" />
                {nextStatus}
              </span>
            ) : nextUpcoming && nextGame.startTimeUTC ? (
              <span className="tabular-nums">
                <LocalDateTime
                  iso={nextGame.startTimeUTC}
                  options={SLATE_TIME_OPTIONS}
                  fallback={nextStatus}
                />
              </span>
            ) : (
              <span>{nextStatus}</span>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs font-extrabold tabular-nums text-foreground">
            <TeamLogoBadge abbrev={nextGame.awayTeam.abbrev} size="xs" />
            <span>
              {nextGame.awayTeam.abbrev}
              {!nextUpcoming ? ` ${nextGame.awayTeam.score ?? 0}` : ""}
            </span>
            <span className="font-normal text-muted-foreground">@</span>
            <span>
              {!nextUpcoming ? `${nextGame.homeTeam.score ?? 0} ` : ""}
              {nextGame.homeTeam.abbrev}
            </span>
            <TeamLogoBadge abbrev={nextGame.homeTeam.abbrev} size="xs" />
          </div>
        </button>
      )}

      {/* Right Compact Controls */}
      <div className="flex h-full shrink-0 items-center gap-0.5 border-l border-border bg-muted/25 px-2 pr-3">
        <span className="hidden px-1.5 text-xs font-semibold tabular-nums text-muted-foreground sm:inline">
          {safeTickerIdx + 1}/{games.length}
        </span>
        <Button
          type="button"
          variant="ghost"
          aria-label="Previous ticker game"
          onClick={() => stepGame(-1)}
          className="size-9 touch-manipulation p-0"
        >
          <ChevronLeft className="size-4.5" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          aria-label={paused ? "Resume ticker" : "Pause ticker"}
          onClick={() => setPaused((p) => !p)}
          className="size-9 touch-manipulation p-0"
        >
          {paused ? (
            <Play className="size-4" />
          ) : (
            <Pause className="size-4" />
          )}
        </Button>
        <Button
          type="button"
          variant="ghost"
          aria-label="Next ticker game"
          onClick={() => stepGame(1)}
          className="size-9 touch-manipulation p-0"
        >
          <ChevronRight className="size-4.5" />
        </Button>
      </div>
    </div>
  );
}
