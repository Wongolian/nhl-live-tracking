"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  PanelsTopLeft,
  RefreshCw,
  Star,
} from "lucide-react";
import { CompactCalendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { formatSlateHeading } from "@/lib/game-helpers";
import type { NhlScoreboardGame, NhlScoreboardResponse } from "@/lib/nhl";

const labels = {
  all: "All games",
  live: "Live",
  upcoming: "Upcoming",
  final: "Final",
  favorite: "Favorite",
};
export type Filter = keyof typeof labels;

interface ToolbarProps {
  data?: NhlScoreboardResponse;
  date: string | null;
  navigate: (date: string | null) => void;
  team: string | null;
  groups: Record<Filter, NhlScoreboardGame[]>;
  filter: Filter;
  filterBy: (filter: Filter) => void;
  compact: boolean;
  toggle: () => void;
  busy: boolean;
  refresh: () => void;
}

export function ScoreboardToolbar({
  data,
  date,
  navigate,
  team,
  groups,
  filter,
  filterBy,
  compact,
  toggle,
  busy,
  refresh,
}: ToolbarProps) {
  const [calendar, show] = useState(false);
  const selected = data?.currentDate ?? date;
  function pick(day: string | null) {
    show(false);
    navigate(day);
  }
  return (
    <>
      <section className="arena">
        <div className="wrap">
          <div className="kicker">
            NHL &nbsp; / &nbsp;{" "}
            {selected
              ? formatSlateHeading(selected) + ", " + selected.slice(0, 4)
              : "Today"}
          </div>
          <h1>Scoreboard</h1>
          <div className="week" aria-label="Game dates">
            <button
              aria-label="Previous date"
              disabled={!data?.prevDate}
              onClick={() => pick(data!.prevDate!)}
            >
              <ChevronLeft />
            </button>
            {data?.gameWeek?.map((day) => (
              <button
                key={day.date}
                onClick={() => pick(day.date)}
                aria-pressed={day.date === selected}
                aria-label={
                  formatSlateHeading(day.date) +
                  ", " +
                  day.numberOfGames +
                  " games"
                }
              >
                <strong>
                  {!date && day.date === selected ? "Today" : day.dayAbbrev}{" "}
                  {Number(day.date.slice(-2))}
                </strong>
                <small>
                  {day.numberOfGames}{" "}
                  {day.numberOfGames === 1 ? "game" : "games"}
                </small>
              </button>
            ))}
            {!data?.gameWeek?.length && <div className="flex-1" />}
            <button
              aria-label="Next date"
              disabled={!data?.nextDate}
              onClick={() => pick(data!.nextDate!)}
            >
              <ChevronRight />
            </button>
            <Popover open={calendar} onOpenChange={show}>
              <PopoverTrigger aria-label="Choose date">
                <CalendarDays size={20} />
              </PopoverTrigger>
              <PopoverContent align="end" className="w-auto p-3">
                <CompactCalendar
                  selectedIsoDate={selected}
                  onSelectDate={pick}
                  onJumpToday={() => pick(null)}
                />
              </PopoverContent>
            </Popover>
          </div>
        </div>
      </section>
      <div className="wrap board-controls">
        <div
          className="filters no-scrollbar"
          role="group"
          aria-label="Game status"
        >
          {(Object.keys(labels) as Filter[]).map((key) =>
            key === "favorite" && !team ? null : (
              <button
                key={key}
                aria-pressed={filter === key}
                onClick={() => filterBy(key)}
              >
                {key === "favorite" ? (
                  <>
                    <Star size={14} />
                    {team}
                  </>
                ) : (
                  labels[key]
                )}
                <span>{groups[key].length}</span>
              </button>
            ),
          )}
        </div>
        <div className="views">
          {date && <button onClick={() => pick(null)}>Today</button>}
          <button aria-label="Refresh scores" onClick={refresh} disabled={busy}>
            <RefreshCw
              size={16}
              className={busy ? "motion-safe:animate-spin" : ""}
            />
          </button>
          <button
            aria-label="Card view"
            aria-pressed={!compact}
            onClick={() => compact && toggle()}
          >
            <LayoutGrid size={17} />
          </button>
          <button
            aria-label="Compact view"
            aria-pressed={compact}
            onClick={() => !compact && toggle()}
          >
            <List size={18} />
          </button>
          <Link href="/multiview">
            <PanelsTopLeft size={16} />
            Multi-View
          </Link>
        </div>
      </div>
    </>
  );
}
