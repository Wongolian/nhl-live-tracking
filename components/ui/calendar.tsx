"use client";

import { useMemo, useState } from "react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { teamMonthScheduleKey } from "@/lib/cacheKeys";
import { useFavoriteTeam } from "@/lib/favorites";
import { jsonFetcher } from "@/lib/fetcher";
import type { NhlClubScheduleMonthResponse } from "@/lib/nhl";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;

/** Parses `YYYY-MM-DD` in local midnight instead of `new Date(iso)` (which parses UTC and shifts back a day in Western timezones). */
function parseIsoLocal(isoDate?: string | null): Date | null {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export interface CompactCalendarProps {
  selectedIsoDate?: string | null;
  todayIsoDate?: string | null;
  onSelectDate: (isoDate: string) => void;
  onJumpToday?: () => void;
}

export function CompactCalendar({
  selectedIsoDate,
  todayIsoDate,
  onSelectDate,
  onJumpToday,
}: CompactCalendarProps) {
  const selectedDate = useMemo(
    () => parseIsoLocal(selectedIsoDate),
    [selectedIsoDate]
  );
  const todayDate = useMemo(
    () => parseIsoLocal(todayIsoDate) ?? new Date(),
    [todayIsoDate]
  );

  const [viewMonth, setViewMonth] = useState<Date>(
    () => startOfMonth(selectedDate ?? todayDate)
  );
  const [prevSelectedIso, setPrevSelectedIso] = useState(selectedIsoDate);
  if (selectedIsoDate !== prevSelectedIso) {
    setPrevSelectedIso(selectedIsoDate);
    if (selectedDate) {
      setViewMonth(startOfMonth(selectedDate));
    }
  }

  const favoriteTeam = useFavoriteTeam();
  const viewYearMonth = format(viewMonth, "yyyy-MM");

  const { data: favSchedule } = useSWR<NhlClubScheduleMonthResponse>(
    favoriteTeam ? teamMonthScheduleKey(favoriteTeam, viewYearMonth) : null,
    jsonFetcher,
    {
      revalidateOnFocus: false,
      dedupingInterval: 60000,
    }
  );

  const favoriteGameDates = useMemo(
    () => new Set((favSchedule?.games ?? []).map((g) => g.gameDate.slice(0, 10))),
    [favSchedule?.games]
  );

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(viewMonth), { weekStartsOn: 0 });
    const end = endOfWeek(endOfMonth(viewMonth), { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end });
  }, [viewMonth]);

  return (
    <div className="w-66 select-none space-y-2.5">
      <div className="flex items-center justify-between gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label="Previous month"
          onClick={() => setViewMonth((prev) => subMonths(prev, 1))}
        >
          <ChevronLeft className="size-4" />
        </Button>

        <span className="text-xs font-semibold tracking-tight text-foreground">
          {format(viewMonth, "MMMM yyyy")}
        </span>

        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label="Next month"
          onClick={() => setViewMonth((prev) => addMonths(prev, 1))}
        >
          <ChevronRight className="size-4" />
        </Button>
      </div>

      <div className="grid grid-cols-7 text-center">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="py-1 text-[0.625rem] font-medium text-muted-foreground"
          >
            {day}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-0.5">
        {days.map((day) => {
          const iso = format(day, "yyyy-MM-dd");
          const inMonth = isSameMonth(day, viewMonth);
          const isSelected = selectedDate ? isSameDay(day, selectedDate) : false;
          const isToday = isSameDay(day, todayDate);
          const hasFavGame = favoriteGameDates.has(iso);

          return (
            <button
              key={iso}
              type="button"
              onClick={() => onSelectDate(iso)}
              aria-label={`${format(day, "MMMM d, yyyy")}${
                hasFavGame && favoriteTeam ? `, ${favoriteTeam} game` : ""
              }`}
              aria-pressed={isSelected}
              className={cn(
                "relative flex h-9 w-full cursor-pointer flex-col items-center justify-center rounded-md text-xs tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                !inMonth && "text-muted-foreground/45",
                inMonth && !isSelected && "text-foreground hover:bg-accent",
                isToday &&
                  !isSelected &&
                  "font-bold text-primary ring-1 ring-inset ring-primary/40",
                isSelected &&
                  "bg-primary font-semibold text-primary-foreground shadow-2xs hover:bg-primary/90"
              )}
            >
              <span>{format(day, "d")}</span>
              {hasFavGame && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute bottom-1 size-1 rounded-full",
                    isSelected
                      ? "bg-primary-foreground"
                      : inMonth
                        ? "bg-foreground/85"
                        : "bg-muted-foreground/45"
                  )}
                />
              )}
            </button>
          );
        })}
      </div>

      {(onJumpToday || favoriteTeam) && (
        <div className="flex items-center justify-between gap-2 border-t border-border pt-2">
          <div className="flex min-w-0 items-center gap-2 text-[0.6875rem] tabular-nums text-muted-foreground">
            {onJumpToday && (
              <span>
                {selectedDate ? format(selectedDate, "EEE, MMM d") : "Select date"}
              </span>
            )}
            {favoriteTeam && (
              <span className="inline-flex items-center gap-1 font-medium text-foreground/80">
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full bg-foreground/85"
                />
                {favoriteTeam} game
              </span>
            )}
          </div>
          {onJumpToday && (
            <Button
              type="button"
              variant="secondary"
              size="xs"
              onClick={() => {
                setViewMonth(startOfMonth(todayDate));
                onJumpToday();
              }}
            >
              Today
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
