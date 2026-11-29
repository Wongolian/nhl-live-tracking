"use client";

import {
  Button,
  ButtonGroup,
  Chip,
  ListBox,
  ScrollShadow,
  Select,
  Spinner,
  Tabs,
  ToggleButton,
} from "@heroui/react";
import { preload } from "swr";
import { scoresKey } from "../../lib/cacheKeys";
import { jsonFetcher } from "../../lib/fetcher";
import { getAllTeams } from "../../lib/teams";
import FavoriteTeamDrawer from "./FavoriteTeamDrawer";

const ALL_TEAMS = getAllTeams();

function formatSlateHeading(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return isoDate ?? "Scoreboard";
  }
  const date = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function formatShortDay(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate ?? "";
  const date = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate.slice(5);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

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
  upcomingCount,
  finalCount,
  statusFilter,
  onStatusFilterChange,
  allFinished,
  isValidating,
}) {
  const activeDate = selectedDate ?? currentDate;
  const activeStateCount =
    (liveCount > 0 ? 1 : 0) +
    (upcomingCount > 0 ? 1 : 0) +
    (finalCount > 0 ? 1 : 0);
  const showStatusTabs = activeStateCount > 1;

  const preloadDate = (date) => {
    if (!date || date === activeDate) return;
    preload(scoresKey(date), jsonFetcher);
  };

  const preloadToday = () => {
    if (!selectedDate) return;
    preload(scoresKey(null), jsonFetcher);
  };

  return (
    <header className="mb-5 flex flex-col gap-3.5">
      {/* Top Row: Slate heading + actions */}
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              {formatSlateHeading(activeDate)}
            </h1>
            {liveCount > 0 && (
              <Chip size="sm" color="danger" variant="soft" className="gap-1.5">
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full bg-danger animate-pulse motion-reduce:animate-none"
                />
                <Chip.Label className="tabular-nums">{liveCount} live</Chip.Label>
              </Chip>
            )}
            {allFinished && gameCount > 0 && (
              <Chip size="sm" variant="soft">
                All final
              </Chip>
            )}
            {isValidating && (
              <Chip size="sm" variant="soft">
                <Spinner color="current" size="sm" />
                <Chip.Label>Syncing</Chip.Label>
              </Chip>
            )}
          </div>
          <p className="text-xs tabular-nums text-muted">
            {gameCount} {gameCount === 1 ? "game" : "games"} scheduled
            {onlyFavorite && favoriteTeam ? ` • Filtered to ${favoriteTeam}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 md:justify-end">
          {/* Mobile / Narrow screen: thumb-friendly bottom Drawer team picker */}
          <div className="flex items-center gap-1.5 md:hidden">
            <FavoriteTeamDrawer
              favoriteTeam={favoriteTeam}
              onSelectFavorite={onSelectFavorite}
              onClearFavorite={onClearFavorite}
            />
            {favoriteTeam && (
              <ToggleButton
                size="sm"
                isSelected={onlyFavorite}
                onChange={onToggleOnlyFavorite}
                className="shrink-0 px-2.5 text-xs"
              >
                {onlyFavorite ? "Only ★" : "Only"}
              </ToggleButton>
            )}
          </div>

          {/* Desktop / Tablet: HeroUI Select with proper truncation & scroll */}
          <div className="hidden md:flex md:items-center md:gap-2">
            <Select
              aria-label="Favorite team"
              className="w-52"
              placeholder="Favorite team"
              value={favoriteTeam ?? null}
              onChange={(key) => onSelectFavorite?.(key ? String(key) : null)}
              onClear={() => onClearFavorite?.()}
            >
              <Select.Trigger className="w-full min-w-0 text-xs">
                <Select.Value className="min-w-0 truncate" />
                <Select.ClearButton />
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover>
                <ListBox className="max-h-72 overflow-y-auto">
                  {ALL_TEAMS.map((team) => (
                    <ListBox.Item
                      key={team.abbrev}
                      id={team.abbrev}
                      textValue={`${team.abbrev} ${team.commonName}`}
                    >
                      {team.abbrev} — {team.commonName}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>

            {favoriteTeam && (
              <ToggleButton
                size="sm"
                isSelected={onlyFavorite}
                onChange={onToggleOnlyFavorite}
              >
                {onlyFavorite ? "Showing favorite" : "Favorite only"}
              </ToggleButton>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {selectedDate && (
              <Button
                size="sm"
                variant="secondary"
                className="px-2.5 text-xs"
                onHoverStart={preloadToday}
                onFocus={preloadToday}
                onPress={onResetToToday}
              >
                Today
              </Button>
            )}

            <ButtonGroup size="sm" variant="outline">
              <Button
                isDisabled={!prevDate}
                aria-label="Previous day"
                className="px-2.5 sm:px-3"
                onHoverStart={() => preloadDate(prevDate)}
                onFocus={() => preloadDate(prevDate)}
                onPress={() => prevDate && onSelectDate(prevDate)}
              >
                <span aria-hidden="true">←</span>
                <span className="hidden sm:inline">Prev</span>
              </Button>
              <Button
                isDisabled={!nextDate}
                aria-label="Next day"
                className="px-2.5 sm:px-3"
                onHoverStart={() => preloadDate(nextDate)}
                onFocus={() => preloadDate(nextDate)}
                onPress={() => nextDate && onSelectDate(nextDate)}
              >
                <ButtonGroup.Separator />
                <span className="hidden sm:inline">Next</span>
                <span aria-hidden="true">→</span>
              </Button>
            </ButtonGroup>
          </div>
        </div>
      </div>

      {/* Bottom Row: 7-day schedule strip + status filter tabs */}
      {(gameWeek.length > 0 || showStatusTabs) && (
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          {gameWeek.length > 0 && (
            <ScrollShadow
              orientation="horizontal"
              hideScrollBar
              size={32}
              className="min-w-0 flex-1 py-0.5"
            >
              <div
                role="group"
                aria-label="Game week schedule"
                className="flex items-center gap-1.5"
              >
                {gameWeek.map((day) => {
                  const isSelected = day.date === activeDate;
                  return (
                    <Button
                      key={day.date}
                      size="sm"
                      variant={isSelected ? "primary" : "outline"}
                      aria-pressed={isSelected}
                      className="shrink-0 gap-1.5 rounded-xl px-3 text-xs tabular-nums"
                      onHoverStart={() => preloadDate(day.date)}
                      onFocus={() => preloadDate(day.date)}
                      onPress={() => onSelectDate(day.date)}
                    >
                      <span className="font-semibold">{day.dayAbbrev}</span>
                      <span className={isSelected ? "opacity-85" : "text-muted"}>
                        {formatShortDay(day.date)}
                      </span>
                      <span
                        className={
                          isSelected
                            ? "rounded-md bg-accent-foreground/20 px-1.5 py-0.5 text-[10px] font-semibold leading-none"
                            : "rounded-md bg-surface-secondary px-1.5 py-0.5 text-[10px] font-medium leading-none text-muted"
                        }
                      >
                        {day.numberOfGames}
                      </span>
                    </Button>
                  );
                })}
              </div>
            </ScrollShadow>
          )}

          {showStatusTabs && (
            <Tabs
              selectedKey={statusFilter}
              onSelectionChange={(key) => onStatusFilterChange(String(key))}
              className="w-full min-w-0 lg:w-auto lg:shrink-0"
            >
              <Tabs.ListContainer className="w-full overflow-x-auto lg:w-auto">
                <Tabs.List
                  aria-label="Filter games by status"
                  className="w-full lg:w-auto"
                >
                  <Tabs.Tab id="all" className="px-2 text-xs whitespace-nowrap sm:px-3">
                    All ({gameCount})
                    <Tabs.Indicator />
                  </Tabs.Tab>
                  {liveCount > 0 && (
                    <Tabs.Tab id="live" className="px-2 text-xs whitespace-nowrap sm:px-3">
                      Live ({liveCount})
                      <Tabs.Indicator />
                    </Tabs.Tab>
                  )}
                  {upcomingCount > 0 && (
                    <Tabs.Tab id="upcoming" className="px-2 text-xs whitespace-nowrap sm:px-3">
                      Upcoming ({upcomingCount})
                      <Tabs.Indicator />
                    </Tabs.Tab>
                  )}
                  {finalCount > 0 && (
                    <Tabs.Tab id="final" className="px-2 text-xs whitespace-nowrap sm:px-3">
                      Final ({finalCount})
                      <Tabs.Indicator />
                    </Tabs.Tab>
                  )}
                </Tabs.List>
              </Tabs.ListContainer>
            </Tabs>
          )}
        </div>
      )}
    </header>
  );
}
