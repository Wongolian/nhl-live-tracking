"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import useSWR, { preload } from "swr";
import { CompactCalendar } from "@/components/ui/calendar";
import { LocalDateTime } from "@/components/ui/local-date-time";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { DATE_REGEX, gameDetailsKey, scoresKey } from "@/lib/cacheKeys";
import { useFavoriteTeam } from "@/lib/favorites";
import { jsonFetcher } from "@/lib/fetcher";
import {
  formatTickerDateParts,
  getBroadcastNetworks,
  getLiveSituationBadge,
} from "@/lib/game-helpers";
import {
  areAllGamesFinished,
  getGameSortPriority,
  getGameStatusLabel,
  isGameLive,
  isGameUpcoming,
} from "@/lib/gameStatus";
import type { NhlScoreboardGame, NhlScoreboardResponse } from "@/lib/nhl";
import { getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";

export const OPEN_QUICK_VIEW_EVENT = "nhl-open-quick-view";
export const CLOSE_QUICK_VIEW_EVENT = "nhl-close-quick-view";

const TICKER_TIME_OPTIONS: Intl.DateTimeFormatOptions = {
  hour: "numeric",
  minute: "2-digit",
};

function TickerGameTile({
  game,
  isDark,
  isFavorite,
  onSelect,
}: {
  game: NhlScoreboardGame;
  isDark: boolean;
  isFavorite: boolean;
  onSelect: (game: NhlScoreboardGame) => void;
}) {
  const isLive = isGameLive(game);
  const isUpcoming = isGameUpcoming(game);
  const inIntermission = Boolean(game.clock?.inIntermission);
  const statusLabel = getGameStatusLabel(game);
  const situationBadge = isLive ? getLiveSituationBadge(game) : null;
  const awaySituationTag =
    situationBadge && situationBadge.startsWith(`${game.awayTeam.abbrev} `)
      ? situationBadge.slice(game.awayTeam.abbrev.length + 1)
      : null;
  const homeSituationTag =
    situationBadge && situationBadge.startsWith(`${game.homeTeam.abbrev} `)
      ? situationBadge.slice(game.homeTeam.abbrev.length + 1)
      : null;
  const neutralSituationTag =
    situationBadge && !awaySituationTag && !homeSituationTag
      ? situationBadge
      : null;
  const networks = getBroadcastNetworks(game.tvBroadcasts).slice(0, 2).join(", ");

  const awayLogo =
    getTeamLogoUrl(game.awayTeam.abbrev, isDark ? "dark" : "light") ||
    game.awayTeam.logo;
  const homeLogo =
    getTeamLogoUrl(game.homeTeam.abbrev, isDark ? "dark" : "light") ||
    game.homeTeam.logo;

  const awayScore = game.awayTeam.score ?? 0;
  const homeScore = game.homeTeam.score ?? 0;
  const awayLeading = !isUpcoming && awayScore > homeScore;
  const homeLeading = !isUpcoming && homeScore > awayScore;

  return (
    <button
      type="button"
      onClick={() => onSelect(game)}
      onMouseEnter={() => preload(gameDetailsKey(game.id), jsonFetcher)}
      onFocus={() => preload(gameDetailsKey(game.id), jsonFetcher)}
      aria-label={`${game.awayTeam.abbrev} at ${game.homeTeam.abbrev}`}
      className={cn(
        "group relative flex h-19.5 w-35.5 shrink-0 cursor-pointer flex-col justify-between border-r border-border px-2.5 py-1.5 text-left transition-colors outline-none hover:bg-accent/70 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:w-38",
        isFavorite && "bg-primary/6 hover:bg-primary/10"
      )}
    >
      {isFavorite && (
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-0.5 bg-primary"
        />
      )}

      {/* Top status line */}
      <div className="flex items-center justify-between gap-1 text-[0.625rem] leading-none tabular-nums">
        {isLive ? (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded px-1 py-0.5 font-bold tracking-tight",
              inIntermission
                ? "bg-secondary text-secondary-foreground"
                : "bg-success/18 text-success dark:bg-success/25"
            )}
          >
            {!inIntermission && (
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-current animate-pulse motion-reduce:animate-none"
              />
            )}
            <span>{statusLabel ?? "LIVE"}</span>
          </span>
        ) : isUpcoming ? (
          <span className="rounded bg-muted px-1.5 py-0.5 font-semibold text-muted-foreground">
            <LocalDateTime
              iso={game.startTimeUTC}
              options={TICKER_TIME_OPTIONS}
              fallback="TBD"
            />
          </span>
        ) : (
          <span className="font-semibold tracking-tight text-muted-foreground">
            {statusLabel ?? "FINAL"}
          </span>
        )}

        {neutralSituationTag && (
          <span className="rounded bg-warning/20 px-1 py-0.5 text-[0.5625rem] font-bold text-amber-800 dark:text-amber-300">
            {neutralSituationTag}
          </span>
        )}
      </div>

      {/* Team rows */}
      <div className="space-y-0.5">
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex min-w-0 items-center gap-1.5">
            {awayLogo && (
              <Image
                src={awayLogo}
                alt=""
                width={18}
                height={18}
                unoptimized
                className="size-4.5 shrink-0 object-contain"
              />
            )}
            <span
              className={cn(
                "truncate text-xs tracking-tight",
                awayLeading || isUpcoming
                  ? "font-bold text-foreground"
                  : "font-medium text-muted-foreground"
              )}
            >
              {game.awayTeam.abbrev}
            </span>
            {awaySituationTag && (
              <span className="shrink-0 rounded bg-amber-500/20 px-1 py-0.5 text-[0.5625rem] leading-none font-bold text-amber-700 dark:text-amber-300">
                {awaySituationTag}
              </span>
            )}
          </div>
          <span
            className={cn(
              "shrink-0 tabular-nums",
              isUpcoming
                ? "text-[0.625rem] font-medium text-muted-foreground"
                : awayLeading
                  ? "text-xs font-extrabold text-foreground"
                  : "text-xs font-medium text-muted-foreground"
            )}
          >
            {isUpcoming ? (game.awayTeam.record ?? "") : awayScore}
          </span>
        </div>

        <div className="flex items-center justify-between gap-1.5">
          <div className="flex min-w-0 items-center gap-1.5">
            {homeLogo && (
              <Image
                src={homeLogo}
                alt=""
                width={18}
                height={18}
                unoptimized
                className="size-4.5 shrink-0 object-contain"
              />
            )}
            <span
              className={cn(
                "truncate text-xs tracking-tight",
                homeLeading || isUpcoming
                  ? "font-bold text-foreground"
                  : "font-medium text-muted-foreground"
              )}
            >
              {game.homeTeam.abbrev}
            </span>
            {homeSituationTag && (
              <span className="shrink-0 rounded bg-amber-500/20 px-1 py-0.5 text-[0.5625rem] leading-none font-bold text-amber-700 dark:text-amber-300">
                {homeSituationTag}
              </span>
            )}
          </div>
          <span
            className={cn(
              "shrink-0 tabular-nums",
              isUpcoming
                ? "text-[0.625rem] font-medium text-muted-foreground"
                : homeLeading
                  ? "text-xs font-extrabold text-foreground"
                  : "text-xs font-medium text-muted-foreground"
            )}
          >
            {isUpcoming ? (game.homeTeam.record ?? "") : homeScore}
          </span>
        </div>
      </div>

      {/* Micro broadcast footer */}
      <div className="truncate text-center text-[0.5625rem] font-medium text-muted-foreground/85">
        {networks || "\u00A0"}
      </div>
    </button>
  );
}

export function ScoreTickerSkeleton() {
  return (
    <div className="w-full border-b border-border bg-card">
      <div className="mx-auto flex h-19.5 w-full max-w-360 items-center overflow-hidden">
        <div className="flex h-full w-9 shrink-0 items-center justify-center border-r border-border">
          <Skeleton className="size-4 rounded" />
        </div>
        <div className="flex h-full w-11 shrink-0 flex-col items-center justify-center gap-1 border-r border-border bg-muted/50">
          <Skeleton className="h-2.5 w-6" />
          <Skeleton className="h-3.5 w-5" />
        </div>
        <div className="flex flex-1 items-center overflow-hidden">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="flex h-19.5 w-37 shrink-0 flex-col justify-between border-r border-border px-2.5 py-2"
            >
              <Skeleton className="h-3 w-14" />
              <div className="space-y-1.5">
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-full" />
              </div>
            </div>
          ))}
        </div>
        <div className="flex h-full shrink-0 items-center border-l border-border">
          <div className="flex h-full w-9 items-center justify-center border-r border-border">
            <Skeleton className="size-4 rounded" />
          </div>
          <div className="flex h-full w-11 items-center justify-center">
            <Skeleton className="size-4 rounded" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function ScoreTickerBar() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const isDark = useIsDarkTheme();
  const favoriteTeam = useFavoriteTeam();

  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);

  const rawDate = pathname === "/" ? searchParams.get("date") : null;
  const selectedDate = rawDate && DATE_REGEX.test(rawDate) ? rawDate : null;

  const { data, isLoading } = useSWR<NhlScoreboardResponse>(
    scoresKey(selectedDate),
    jsonFetcher,
    {
      refreshInterval: (latestData) => {
        const latestGames = latestData?.games ?? [];
        if (areAllGamesFinished(latestGames)) return 0;
        return latestGames.some(isGameLive) ? 15000 : 60000;
      },
      revalidateOnFocus: true,
      revalidateIfStale: false,
      dedupingInterval: 5000,
    }
  );

  const games = useMemo(() => {
    const rawGames = data?.games ?? [];
    return [...rawGames].sort((a, b) => {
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

      const tA = a.startTimeUTC ? Date.parse(a.startTimeUTC) : 0;
      const tB = b.startTimeUTC ? Date.parse(b.startTimeUTC) : 0;
      return tA - tB || a.id - b.id;
    });
  }, [data?.games, favoriteTeam]);

  const updateScrollButtons = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateScrollButtons();
    const el = scrollerRef.current;
    if (!el) return;

    const onResize = () => updateScrollButtons();
    window.addEventListener("resize", onResize);
    el.addEventListener("scroll", updateScrollButtons, { passive: true });
    return () => {
      window.removeEventListener("resize", onResize);
      el.removeEventListener("scroll", updateScrollButtons);
    };
  }, [games.length, updateScrollButtons]);

  const scrollByAmount = (direction: "left" | "right") => {
    const el = scrollerRef.current;
    if (!el) return;
    const distance = Math.max(el.clientWidth * 0.72, 280);
    el.scrollBy({
      left: direction === "left" ? -distance : distance,
      behavior: "smooth",
    });
  };

  const navigateToDate = (isoDate: string | null) => {
    setCalendarOpen(false);
    window.dispatchEvent(new Event(CLOSE_QUICK_VIEW_EVENT));
    const nextUrl = isoDate ? `/?date=${encodeURIComponent(isoDate)}` : "/";
    if (pathname === "/") {
      window.history.replaceState(null, "", nextUrl);
    } else {
      router.push(nextUrl);
    }
  };

  const handleSelectGame = (game: NhlScoreboardGame) => {
    if (pathname === "/") {
      window.dispatchEvent(
        new CustomEvent<NhlScoreboardGame>(OPEN_QUICK_VIEW_EVENT, {
          detail: game,
        })
      );
    } else {
      router.push(`/game/${game.id}`);
    }
  };

  const activeIsoDate = selectedDate ?? data?.currentDate ?? null;
  const dateParts = formatTickerDateParts(activeIsoDate);

  if (isLoading && !data) {
    return <ScoreTickerSkeleton />;
  }

  return (
    <div
      aria-label="Live NHL scoreboard ticker"
      className="w-full border-b border-border bg-card shadow-2xs"
    >
      <div className="mx-auto flex h-19.5 w-full max-w-360 items-stretch">
        {/* Left scroll control */}
        <button
          type="button"
          onClick={() => scrollByAmount("left")}
          disabled={!canScrollLeft}
          aria-label="Scroll ticker left"
          className="hidden h-full w-8 shrink-0 cursor-pointer items-center justify-center border-r border-border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:cursor-default disabled:opacity-30 sm:flex"
        >
          <ChevronLeft className="size-4" />
        </button>

        {/* Vertical date stamp pill (DEC 10) */}
        <button
          type="button"
          onClick={() => setCalendarOpen(true)}
          aria-label="Change scoreboard date"
          className="flex h-full w-11 shrink-0 cursor-pointer flex-col items-center justify-center border-r border-border bg-muted/65 px-1 text-center transition-colors hover:bg-accent"
        >
          <span className="text-[0.625rem] font-bold tracking-wider text-muted-foreground">
            {dateParts.month}
          </span>
          <span className="text-xs font-extrabold tabular-nums text-foreground">
            {dateParts.day || "—"}
          </span>
        </button>

        {/* Horizontally scrollable game tiles */}
        <div
          ref={scrollerRef}
          className="no-scrollbar flex min-w-0 flex-1 items-stretch overflow-x-auto scroll-smooth"
        >
          {games.length === 0 ? (
            <div className="flex flex-1 items-center justify-center px-4 text-xs text-muted-foreground">
              No NHL games scheduled for {activeIsoDate ?? "this date"}.
            </div>
          ) : (
            games.map((game) => {
              const isFav =
                Boolean(favoriteTeam) &&
                (game.awayTeam.abbrev === favoriteTeam ||
                  game.homeTeam.abbrev === favoriteTeam);
              return (
                <TickerGameTile
                  key={game.id}
                  game={game}
                  isDark={isDark}
                  isFavorite={isFav}
                  onSelect={handleSelectGame}
                />
              );
            })
          )}
        </div>

        {/* Right scroll control + compact calendar picker */}
        <div className="flex h-full shrink-0 items-stretch border-l border-border">
          <button
            type="button"
            onClick={() => scrollByAmount("right")}
            disabled={!canScrollRight}
            aria-label="Scroll ticker right"
            className="hidden h-full w-8 cursor-pointer items-center justify-center border-r border-border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:cursor-default disabled:opacity-30 sm:flex"
          >
            <ChevronRight className="size-4" />
          </button>

          <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label="Open calendar date picker"
                className={cn(
                  "flex h-full w-11 cursor-pointer items-center justify-center text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                  selectedDate && "text-primary"
                )}
              >
                <CalendarDays className="size-4.5" />
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-auto p-3">
              <CompactCalendar
                selectedIsoDate={activeIsoDate}
                todayIsoDate={selectedDate ? null : data?.currentDate}
                onSelectDate={(iso) => navigateToDate(iso)}
                onJumpToday={() => navigateToDate(null)}
              />
            </PopoverContent>
          </Popover>
        </div>
      </div>
    </div>
  );
}
