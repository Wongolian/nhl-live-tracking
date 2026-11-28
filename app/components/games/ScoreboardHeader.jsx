"use client";

import { Button, Chip } from "@heroui/react";
import { getAllTeams } from "../../lib/teams";

const ALL_TEAMS = getAllTeams();

export default function ScoreboardHeader({
  currentDate,
  prevDate,
  nextDate,
  gameWeek = [],
  selectedDate,
  onSelectDate,
  onResetToToday,
  favoriteTeam,
  onSelectFavorite,
  onlyFavorite,
  onToggleOnlyFavorite,
  onClearFavorite,
  gameCount,
  liveCount,
  allFinished,
  isValidating,
}) {
  const activeDate = selectedDate ?? currentDate;

  return (
    <div className="mb-3.5 flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-600 dark:text-neutral-400">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold uppercase tracking-wider text-neutral-900 dark:text-neutral-100">
            {activeDate ?? "Slate"}
          </span>
          <span className="text-neutral-400 dark:text-neutral-600">•</span>
          <span>
            {gameCount} {gameCount === 1 ? "Game" : "Games"}
          </span>
          {liveCount > 0 && (
            <Chip size="sm" color="success" variant="soft">
              {liveCount} Live
            </Chip>
          )}
          {allFinished && gameCount > 0 && (
            <Chip size="sm" variant="soft">
              All Final
            </Chip>
          )}

          {/* Favorite Team Selector */}
          <div className="flex items-center gap-1.5">
            <label
              htmlFor="favorite-team-select"
              className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400"
            >
              Fav Team:
            </label>
            <select
              id="favorite-team-select"
              value={favoriteTeam ?? ""}
              onChange={(e) => onSelectFavorite?.(e.target.value || null)}
              className="h-6 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2 text-[11px] font-semibold text-neutral-800 dark:text-neutral-200 focus:outline-none"
            >
              <option value="">None</option>
              {ALL_TEAMS.map((team) => (
                <option key={team.abbrev} value={team.abbrev}>
                  {team.abbrev} — {team.commonName}
                </option>
              ))}
            </select>

            {favoriteTeam && (
              <>
                <Button
                  size="sm"
                  variant={onlyFavorite ? "solid" : "bordered"}
                  className="h-6 px-2 text-[11px] border-neutral-300 dark:border-neutral-700"
                  onPress={onToggleOnlyFavorite}
                >
                  {onlyFavorite ? "Showing Fav" : "Fav Only"}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-6 px-1.5 text-[11px] text-neutral-500"
                  onPress={onClearFavorite}
                >
                  Clear
                </Button>
              </>
            )}
          </div>

          {selectedDate && (
            <Button
              size="sm"
              variant="flat"
              className="h-6 px-2 text-[11px]"
              onPress={onResetToToday}
            >
              Today
            </Button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {isValidating && (
            <Chip size="sm" variant="soft">
              Syncing…
            </Chip>
          )}
          <Button
            size="sm"
            variant="bordered"
            className="h-7 px-2.5 text-xs border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200"
            isDisabled={!prevDate}
            onPress={() => prevDate && onSelectDate(prevDate)}
          >
            ← Prev
          </Button>
          <Button
            size="sm"
            variant="bordered"
            className="h-7 px-2.5 text-xs border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200"
            isDisabled={!nextDate}
            onPress={() => nextDate && onSelectDate(nextDate)}
          >
            Next →
          </Button>
        </div>
      </div>

      {gameWeek.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {gameWeek.map((day) => {
            const isSelected = day.date === activeDate;
            return (
              <button
                key={day.date}
                type="button"
                onClick={() => onSelectDate(day.date)}
                className={
                  isSelected
                    ? "flex items-center gap-1.5 rounded-lg bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 px-2.5 py-1 text-[11px] font-semibold shrink-0 shadow-xs transition"
                    : "flex items-center gap-1.5 rounded-lg bg-white/90 dark:bg-neutral-900/90 border border-neutral-200/90 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800/80 px-2.5 py-1 text-[11px] shrink-0 transition"
                }
              >
                <span>{day.dayAbbrev}</span>
                <span className="opacity-75">{day.date.slice(5)}</span>
                <span
                  className={
                    isSelected
                      ? "rounded bg-white/20 dark:bg-neutral-900/15 px-1.5 py-0.5 text-[10px] leading-none"
                      : "rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400 px-1.5 py-0.5 text-[10px] leading-none"
                  }
                >
                  {day.numberOfGames}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}