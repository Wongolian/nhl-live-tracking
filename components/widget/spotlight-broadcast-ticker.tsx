"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Pause, Play, Star } from "lucide-react";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { gameDetailsKey } from "@/lib/cacheKeys";
import { jsonFetcher } from "@/lib/fetcher";
import { formatSavePct } from "@/lib/formatters";
import {
  getBroadcastSummary,
  getLatestGoalSummary,
} from "@/lib/game-helpers";
import {
  formatPeriodLabel,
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
import {
  getDistinctTeamBarColors,
  getTeamByAbbrev,
  getTeamLogoUrl,
} from "@/lib/teams";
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

  const awayAbbrev = tickerGame.awayTeam.abbrev;
  const homeAbbrev = tickerGame.homeTeam.abbrev;
  const awayCommon =
    tickerGame.awayTeam.commonName?.default ??
    getTeamByAbbrev(awayAbbrev)?.commonName ??
    awayAbbrev;
  const homeCommon =
    tickerGame.homeTeam.commonName?.default ??
    getTeamByAbbrev(homeAbbrev)?.commonName ??
    homeAbbrev;
  const awayScore = tickerGame.awayTeam.score ?? 0;
  const homeScore = tickerGame.homeTeam.score ?? 0;
  const finished = !live && !upcoming;
  const awayWon = finished && awayScore > homeScore;
  const homeWon = finished && homeScore > awayScore;
  const statusLabel = getGameStatusLabel(tickerGame) ?? "FINAL";
  const isViewing = tickerGame.id === activeGameId;

  const [awayColor, homeColor] = getDistinctTeamBarColors(
    awayAbbrev,
    homeAbbrev,
    isDark
  );

  const logoMode = isDark ? "dark" : "light";
  const awayLogo = getTeamLogoUrl(awayAbbrev, logoMode);
  const homeLogo = getTeamLogoUrl(homeAbbrev, logoMode);

  const stepGame = (delta: number) => {
    setSlideIdx(0);
    setTickerIdx((prev) => (prev + delta + games.length) % games.length);
  };

  const nextUpcoming = nextGame ? isGameUpcoming(nextGame) : false;
  const nextLive = nextGame ? isGameLive(nextGame) : false;
  const nextStatus = nextGame ? (getGameStatusLabel(nextGame) ?? "FINAL") : "";

  const isIntermission = Boolean(tickerGame.clock?.inIntermission);
  const periodShort = tickerGame.periodDescriptor
    ? formatPeriodLabel(tickerGame.periodDescriptor, 1, "short")
    : "";
  const timeRemaining = tickerGame.clock?.timeRemaining;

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

      {/* Main 3-Zone Ticker: Stacked Teams | Period/Clock | Animated Info */}
      <button
        type="button"
        onClick={() => onSelectGame(tickerGame.id)}
        title="Jump Spotlight to this game"
        className="flex h-full min-w-0 flex-1 cursor-pointer items-center pl-1 text-left transition-colors hover:bg-muted/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        {/* Zone 1: Stacked Away (Top) & Home (Bottom) with larger raw logos */}
        <div
          key={`teams-${tickerGame.id}`}
          className="flex h-full w-52 shrink-0 flex-col justify-center gap-1.5 border-r border-border/70 px-3.5 py-1.5 tabular-nums sm:w-64 animate-in fade-in duration-200 motion-reduce:animate-none"
        >
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="h-5 w-1 shrink-0 rounded-full"
              style={{ backgroundColor: awayColor }}
            />
            <Image
              unoptimized
              src={awayLogo}
              alt={awayAbbrev}
              width={36}
              height={36}
              className="size-8 shrink-0 object-contain sm:size-9"
            />
            <span
              className={cn(
                "flex min-w-0 flex-1 items-center gap-1 text-base sm:text-lg",
                homeWon
                  ? "font-semibold text-muted-foreground"
                  : "font-black tracking-tight text-foreground"
              )}
            >
              <span className="truncate">{awayCommon}</span>
              {favoriteTeam === awayAbbrev && (
                <Star className="size-3.5 shrink-0 fill-amber-400 text-amber-500" />
              )}
            </span>
            {!upcoming && (
              <span
                className={cn(
                  "text-xl sm:text-2xl",
                  homeWon
                    ? "font-semibold text-muted-foreground"
                    : "font-black text-foreground"
                )}
              >
                {awayScore}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="h-5 w-1 shrink-0 rounded-full"
              style={{ backgroundColor: homeColor }}
            />
            <Image
              unoptimized
              src={homeLogo}
              alt={homeAbbrev}
              width={36}
              height={36}
              className="size-8 shrink-0 object-contain sm:size-9"
            />
            <span
              className={cn(
                "flex min-w-0 flex-1 items-center gap-1 text-base sm:text-lg",
                awayWon
                  ? "font-semibold text-muted-foreground"
                  : "font-black tracking-tight text-foreground"
              )}
            >
              <span className="truncate">{homeCommon}</span>
              {favoriteTeam === homeAbbrev && (
                <Star className="size-3.5 shrink-0 fill-amber-400 text-amber-500" />
              )}
            </span>
            {!upcoming && (
              <span
                className={cn(
                  "text-xl sm:text-2xl",
                  awayWon
                    ? "font-semibold text-muted-foreground"
                    : "font-black text-foreground"
                )}
              >
                {homeScore}
              </span>
            )}
          </div>
        </div>

        {/* Zone 2: Clean 2-Line Broadcast Period & Clock */}
        <div className="flex h-full w-28 shrink-0 flex-col items-center justify-center gap-0.5 border-r border-border/70 px-2.5 text-center tabular-nums sm:w-32">
          {live ? (
            <>
              <span className="inline-flex items-center gap-1.5 text-[0.6875rem] font-extrabold uppercase tracking-wider text-live">
                <span className="size-1.5 rounded-full bg-live animate-pulse motion-reduce:animate-none" />
                {isIntermission ? "LIVE" : periodShort || "LIVE"}
              </span>
              <span className="text-lg font-black leading-tight tracking-tight text-foreground">
                {isIntermission ? "INT" : (timeRemaining ?? statusLabel)}
              </span>
              {isIntermission && periodShort && (
                <span className="text-[0.625rem] font-semibold uppercase tracking-wider text-muted-foreground">
                  End {periodShort}
                </span>
              )}
            </>
          ) : upcoming && tickerGame.startTimeUTC ? (
            <>
              <span className="text-[0.625rem] font-bold uppercase tracking-widest text-muted-foreground">
                Puck drop
              </span>
              <span className="text-base font-extrabold leading-tight text-foreground">
                <LocalDateTime
                  iso={tickerGame.startTimeUTC}
                  options={SLATE_TIME_OPTIONS}
                  fallback={statusLabel}
                />
              </span>
            </>
          ) : (
            <span className="text-base font-black tracking-tight uppercase text-foreground">
              {statusLabel}
            </span>
          )}

          {isViewing && (
            <span className="mt-0.5 text-[0.625rem] font-bold uppercase tracking-wider text-primary">
              Viewing
            </span>
          )}
        </div>

        {/* Zone 3: Animated Info / Stats Section (with slide dots here) */}
        <div className="flex h-full min-w-0 flex-1 flex-col justify-center gap-1.5 px-4 py-1.5">
          {activeSlide && (
            <div
              key={`slide-${tickerGame.id}-${safeSlideIdx}`}
              className="flex min-w-0 flex-col gap-1 tabular-nums animate-in fade-in slide-in-from-bottom-1.5 duration-300 motion-reduce:animate-none"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex shrink-0 rounded bg-primary/15 px-2 py-0.5 text-[0.6875rem] font-extrabold uppercase tracking-wider text-primary">
                  {activeSlide.badge}
                </span>

                {slides.length > 1 && (
                  <div aria-hidden="true" className="flex items-center gap-1">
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
              <p className="line-clamp-2 text-sm font-semibold leading-snug text-foreground sm:text-base">
                {activeSlide.items.join("   •   ")}
              </p>
            </div>
          )}
        </div>
      </button>

      {/* Up Next Preview Block */}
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
            <Image
              unoptimized
              src={getTeamLogoUrl(nextGame.awayTeam.abbrev, logoMode)}
              alt={nextGame.awayTeam.abbrev}
              width={20}
              height={20}
              className="size-5 shrink-0 object-contain"
            />
            <span>
              {nextGame.awayTeam.abbrev}
              {!nextUpcoming ? ` ${nextGame.awayTeam.score ?? 0}` : ""}
            </span>
            <span className="font-normal text-muted-foreground">@</span>
            <span>
              {!nextUpcoming ? `${nextGame.homeTeam.score ?? 0} ` : ""}
              {nextGame.homeTeam.abbrev}
            </span>
            <Image
              unoptimized
              src={getTeamLogoUrl(nextGame.homeTeam.abbrev, logoMode)}
              alt={nextGame.homeTeam.abbrev}
              width={20}
              height={20}
              className="size-5 shrink-0 object-contain"
            />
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
