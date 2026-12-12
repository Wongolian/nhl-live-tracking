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
import { Button } from "@/components/ui/button";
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

          return (
            <button
              key={iso}
              type="button"
              onClick={() => onSelectDate(iso)}
              aria-label={format(day, "MMMM d, yyyy")}
              aria-pressed={isSelected}
              className={cn(
                "flex h-8 w-full cursor-pointer items-center justify-center rounded-md text-xs tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                !inMonth && "text-muted-foreground/45",
                inMonth && !isSelected && "text-foreground hover:bg-accent",
                isToday &&
                  !isSelected &&
                  "font-bold text-primary ring-1 ring-inset ring-primary/40",
                isSelected &&
                  "bg-primary font-semibold text-primary-foreground shadow-2xs hover:bg-primary/90"
              )}
            >
              {format(day, "d")}
            </button>
          );
        })}
      </div>

      {onJumpToday && (
        <div className="flex items-center justify-between border-t border-border pt-2">
          <span className="text-[0.6875rem] tabular-nums text-muted-foreground">
            {selectedDate ? format(selectedDate, "EEE, MMM d") : "Select date"}
          </span>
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
        </div>
      )}
    </div>
  );
}
