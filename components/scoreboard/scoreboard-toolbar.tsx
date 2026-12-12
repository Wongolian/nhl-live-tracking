"use client";

import { useState } from "react";
import Image from "next/image";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Star,
} from "lucide-react";
import { preload } from "swr";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CompactCalendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { scoresKey } from "@/lib/cacheKeys";
import { jsonFetcher } from "@/lib/fetcher";
import { formatShortDay, formatSlateHeading } from "@/lib/game-helpers";
import type { NhlGameWeekDay } from "@/lib/nhl";
import { getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";

export type ScoreboardStatusFilter = "all" | "live" | "upcoming" | "final";

interface ScoreboardToolbarProps {
  currentDate?: string;
  prevDate?: string;
  nextDate?: string;
  gameWeek: NhlGameWeekDay[];
  selectedDate: string | null;
  onSelectDate: (date: string) => void;
  onResetToToday: () => void;
  favoriteTeam: string | null;
  onlyFavorite: boolean;
  onToggleOnlyFavorite: () => void;
  gameCount: number;
  liveCount: number;
  upcomingCount: number;
  finalCount: number;
  statusFilter: ScoreboardStatusFilter;
  onStatusFilterChange: (filter: ScoreboardStatusFilter) => void;
  allFinished: boolean;
  isValidating: boolean;
}

export function ScoreboardToolbar({
  currentDate,
  prevDate,
  nextDate,
  gameWeek,
  selectedDate,
  onSelectDate,
  onResetToToday,
  favoriteTeam,
  onlyFavorite,
  onToggleOnlyFavorite,
  gameCount,
  liveCount,
  upcomingCount,
  finalCount,
  statusFilter,
  onStatusFilterChange,
  allFinished,
  isValidating,
}: ScoreboardToolbarProps) {
  const isDark = useIsDarkTheme();
  const [calendarOpen, setCalendarOpen] = useState(false);

  const activeDate = selectedDate ?? currentDate ?? null;
  const activeStateCount =
    (liveCount > 0 ? 1 : 0) +
    (upcomingCount > 0 ? 1 : 0) +
    (finalCount > 0 ? 1 : 0);
  const showStatusTabs = activeStateCount > 1;

  const preloadDate = (date?: string | null) => {
    if (!date || date === activeDate) return;
    preload(scoresKey(date), jsonFetcher);
  };

  const preloadToday = () => {
    if (!selectedDate) return;
    preload(scoresKey(null), jsonFetcher);
  };

  return (
    <section aria-label="Scoreboard controls" className="mb-6 space-y-4">
      {/* Row 1: Slate title + status + team & date controls */}
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {formatSlateHeading(activeDate)}
            </h1>

            {liveCount > 0 && (
              <Badge variant="live" className="gap-1.5 tabular-nums">
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full bg-current animate-pulse motion-reduce:animate-none"
                />
                {liveCount} live
              </Badge>
            )}

            {allFinished && gameCount > 0 && (
              <Badge variant="secondary">All final</Badge>
            )}

            {isValidating && (
              <Badge variant="muted" className="gap-1 font-medium">
                <Loader2 className="size-3 animate-spin motion-reduce:animate-none" />
                Syncing
              </Badge>
            )}
          </div>

          <p className="text-xs tabular-nums text-muted-foreground">
            {gameCount} {gameCount === 1 ? "game" : "games"} on slate
            {onlyFavorite && favoriteTeam
              ? ` • Filtered to ${favoriteTeam}`
              : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 md:justify-end">
          {favoriteTeam && (
            <Button
              type="button"
              size="sm"
              variant={onlyFavorite ? "default" : "outline"}
              onClick={onToggleOnlyFavorite}
              aria-pressed={onlyFavorite}
              title={
                onlyFavorite
                  ? `Showing ${favoriteTeam} only — click to show all games`
                  : `Filter to ${favoriteTeam} only`
              }
              className="h-8 gap-1.5 px-2.5 text-xs font-bold"
            >
              <Star
                className={cn(
                  "size-3.5",
                  onlyFavorite
                    ? "fill-current"
                    : "fill-amber-400 text-amber-500"
                )}
              />
              <Image
                src={getTeamLogoUrl(favoriteTeam, isDark ? "dark" : "light")}
                alt={favoriteTeam}
                width={16}
                height={16}
                className="size-4 object-contain"
              />
              <span>{favoriteTeam}</span>
            </Button>
          )}

          <div className="flex shrink-0 items-center gap-1.5">
            {selectedDate && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onMouseEnter={preloadToday}
                onFocus={preloadToday}
                onClick={onResetToToday}
              >
                Today
              </Button>
            )}

            <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label="Pick a date"
                  className={cn(selectedDate && "border-primary/50 text-primary")}
                >
                  <CalendarDays className="size-4" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-auto p-3">
                <CompactCalendar
                  selectedIsoDate={activeDate}
                  todayIsoDate={selectedDate ? null : currentDate}
                  onSelectDate={(iso) => {
                    setCalendarOpen(false);
                    onSelectDate(iso);
                  }}
                  onJumpToday={() => {
                    setCalendarOpen(false);
                    onResetToToday();
                  }}
                />
              </PopoverContent>
            </Popover>

            <div className="inline-flex items-center overflow-hidden rounded-lg border border-border bg-card shadow-2xs">
              <button
                type="button"
                disabled={!prevDate}
                aria-label="Previous day"
                onMouseEnter={() => preloadDate(prevDate)}
                onFocus={() => preloadDate(prevDate)}
                onClick={() => prevDate && onSelectDate(prevDate)}
                className="inline-flex h-8 cursor-pointer items-center gap-1 px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-40 sm:px-3"
              >
                <ChevronLeft className="size-3.5" />
                <span className="hidden sm:inline">Prev</span>
              </button>
              <span aria-hidden="true" className="h-4 w-px bg-border" />
              <button
                type="button"
                disabled={!nextDate}
                aria-label="Next day"
                onMouseEnter={() => preloadDate(nextDate)}
                onFocus={() => preloadDate(nextDate)}
                onClick={() => nextDate && onSelectDate(nextDate)}
                className="inline-flex h-8 cursor-pointer items-center gap-1 px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-40 sm:px-3"
              >
                <span className="hidden sm:inline">Next</span>
                <ChevronRight className="size-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: 7-day slate selector + status filter tabs */}
      {(gameWeek.length > 0 || showStatusTabs) && (
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          {gameWeek.length > 0 && (
            <div
              role="group"
              aria-label="7-day schedule"
              className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5"
            >
              {gameWeek.map((day) => {
                const isSelected = day.date === activeDate;
                return (
                  <button
                    key={day.date}
                    type="button"
                    aria-pressed={isSelected}
                    onMouseEnter={() => preloadDate(day.date)}
                    onFocus={() => preloadDate(day.date)}
                    onClick={() => onSelectDate(day.date)}
                    className={cn(
                      "inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs tabular-nums transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isSelected
                        ? "border-primary bg-primary font-semibold text-primary-foreground shadow-2xs"
                        : "border-border bg-card text-foreground hover:bg-accent"
                    )}
                  >
                    <span className="font-semibold">{day.dayAbbrev}</span>
                    <span
                      className={
                        isSelected
                          ? "text-primary-foreground/85"
                          : "text-muted-foreground"
                      }
                    >
                      {formatShortDay(day.date)}
                    </span>
                    <span
                      className={cn(
                        "rounded px-1.5 py-0.5 text-[0.625rem] font-semibold leading-none",
                        isSelected
                          ? "bg-primary-foreground/20 text-primary-foreground"
                          : "bg-secondary text-muted-foreground"
                      )}
                    >
                      {day.numberOfGames}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {showStatusTabs && (
            <Tabs
              value={statusFilter}
              onValueChange={(value) =>
                onStatusFilterChange(value as ScoreboardStatusFilter)
              }
              className="w-full lg:w-auto lg:shrink-0"
            >
              <TabsList className="w-full lg:w-auto">
                <TabsTrigger value="all" className="tabular-nums">
                  All ({gameCount})
                </TabsTrigger>
                {liveCount > 0 && (
                  <TabsTrigger value="live" className="tabular-nums">
                    Live ({liveCount})
                  </TabsTrigger>
                )}
                {upcomingCount > 0 && (
                  <TabsTrigger value="upcoming" className="tabular-nums">
                    Upcoming ({upcomingCount})
                  </TabsTrigger>
                )}
                {finalCount > 0 && (
                  <TabsTrigger value="final" className="tabular-nums">
                    Final ({finalCount})
                  </TabsTrigger>
                )}
              </TabsList>
            </Tabs>
          )}
        </div>
      )}
    </section>
  );
}
