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
import { SegmentedControl } from "@/components/ui/segmented-control";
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
    <section aria-label="Scoreboard controls" className="mb-6 space-y-3">
      {/* Row 1: Date heading + unified date strip */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {formatSlateHeading(activeDate)}
          </h1>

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

        <div className="flex items-center gap-1.5">
          {selectedDate && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onMouseEnter={preloadToday}
              onFocus={preloadToday}
              onClick={onResetToToday}
              className="h-9 shrink-0 px-3 text-xs font-semibold"
            >
              Today
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={!prevDate}
            aria-label="Previous day"
            onMouseEnter={() => preloadDate(prevDate)}
            onFocus={() => preloadDate(prevDate)}
            onClick={() => prevDate && onSelectDate(prevDate)}
            className="size-9 shrink-0"
          >
            <ChevronLeft className="size-4" />
          </Button>

          {gameWeek.length > 0 && (
            <div
              role="group"
              aria-label="7-day schedule"
              className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5 xl:flex-initial"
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
                      "flex h-10 min-w-15 shrink-0 cursor-pointer flex-col items-center justify-center rounded-lg border px-2.5 text-center tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isSelected
                        ? "border-primary bg-primary text-primary-foreground shadow-2xs"
                        : "border-border bg-card text-foreground hover:bg-accent"
                    )}
                  >
                    <span className="text-[0.6875rem] font-semibold leading-tight tracking-tight">
                      {day.dayAbbrev} {formatShortDay(day.date)}
                    </span>
                    <span
                      className={cn(
                        "text-[0.625rem] leading-tight",
                        isSelected
                          ? "text-primary-foreground/85"
                          : "text-muted-foreground"
                      )}
                    >
                      {day.numberOfGames}{" "}
                      {day.numberOfGames === 1 ? "game" : "games"}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={!nextDate}
            aria-label="Next day"
            onMouseEnter={() => preloadDate(nextDate)}
            onFocus={() => preloadDate(nextDate)}
            onClick={() => nextDate && onSelectDate(nextDate)}
            className="size-9 shrink-0"
          >
            <ChevronRight className="size-4" />
          </Button>

          <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Pick a date"
                className={cn(
                  "size-9 shrink-0",
                  selectedDate && "border-primary/50 text-primary"
                )}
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
        </div>
      </div>

      {/* Row 2: Status filter + favorite team toggle */}
      {(showStatusTabs || favoriteTeam) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {showStatusTabs ? (
            <SegmentedControl
              ariaLabel="Filter games by status"
              value={statusFilter}
              onValueChange={onStatusFilterChange}
              className="w-full justify-between sm:w-auto"
              options={[
                { value: "all", label: "All", count: gameCount },
                ...(liveCount > 0
                  ? [{ value: "live" as const, label: "Live", count: liveCount }]
                  : []),
                ...(upcomingCount > 0
                  ? [
                      {
                        value: "upcoming" as const,
                        label: "Upcoming",
                        count: upcomingCount,
                      },
                    ]
                  : []),
                ...(finalCount > 0
                  ? [{ value: "final" as const, label: "Final", count: finalCount }]
                  : []),
              ]}
            />
          ) : (
            <span />
          )}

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
              className="h-8 gap-1.5 rounded-full px-3 text-xs font-bold"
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
        </div>
      )}
    </section>
  );
}
