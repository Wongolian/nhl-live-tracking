"use client";
import { useQueryValue } from "@/lib/use-query-value";
import { TableSkeleton } from "@/components/ui/loading-skeletons";
import { TeamLogoBadge } from "@/components/ui/team-logo-badge";
import { jersey } from "@/lib/jersey";

import { useState } from "react";
import Link from "next/link";
import { CalendarDays } from "lucide-react";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { CompactCalendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { isCalendarDate, standingsKey } from "@/lib/cacheKeys";
import { useFavoriteTeam } from "@/lib/favorites";
import { jsonFetcher } from "@/lib/fetcher";
import { formatSlateHeading } from "@/lib/game-helpers";
import type { NhlStandingsResponse } from "@/lib/nhl";
import { StandingsTable } from "./standings-table";

const views = ["League", "Conference", "Division", "Wild Card"].map(
  (value) => ({ value, label: value }),
);
const conferences = ["Eastern", "Western"];

export function StandingsClient() {
  const favorite = useFavoriteTeam();
  const [dayParam, change] = useQueryValue("date", "", isCalendarDate);
  const date = dayParam || null;
  const [calendar, show] = useState(false);
  const [view, switchView] = useQueryValue("view", "League", v => views.some(item => item.value === v));
  const { data, error, isLoading, mutate } = useSWR<NhlStandingsResponse>(
    standingsKey(date),
    jsonFetcher,
    { revalidateIfStale: false, dedupingInterval: 30000 },
  );
  const rows = data?.standings ?? [];
  const day = date ?? rows[0]?.date;
  const league = [...rows].sort((a, b) => a.leagueSequence - b.leagueSequence);
  function pick(value: string | null) {
    change(value ?? "");
    show(false);
  }
  return (
    <div className="wrap flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto">Standings</h1>
        {date && (
          <Button variant="ghost" onClick={() => pick(null)}>
            Current
          </Button>
        )}
        <Popover open={calendar} onOpenChange={show}>
          <PopoverTrigger asChild>
            <Button variant="outline">
              <CalendarDays />
              {day ? formatSlateHeading(day) : "Choose date"}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-auto p-3">
            <CompactCalendar
              selectedIsoDate={day}
              onSelectDate={pick}
              onJumpToday={() => pick(null)}
            />
          </PopoverContent>
        </Popover>
      </div>
      {league.length > 0 && (
        <div className="leader-strip">
          {league.slice(0, 3).map((t) => (
            <Link
              key={t.leagueSequence}
              style={jersey(t.teamAbbrev.default)}
              href={"/teams/" + t.teamAbbrev.default}
            >
              <TeamLogoBadge size="xl" abbrev={t.teamAbbrev.default} />
              <b>#{t.leagueSequence}</b>
              <strong>{t.teamName.default}</strong>
              <span>{t.points} PTS</span>
            </Link>
          ))}
        </div>
      )}
      <div className="overflow-x-auto">
        <SegmentedControl
          value={view}
          onValueChange={switchView}
          options={views}
          ariaLabel="Standings view"
        />
      </div>
      {error && (
        <div role="alert">
          Standings unavailable.{" "}
          <Button onClick={() => void mutate()}>Retry</Button>
        </div>
      )}
      {!rows.length && !error && (isLoading ? (
        <TableSkeleton label="Loading standings" rows={8} />
      ) : (
        <p>No standings available for this date.</p>
      ))}
      {rows.length > 0 &&
        (view === "League" ? (
          <StandingsTable
            title="League rankings"
            teams={league}
            favoriteTeam={favorite}
          />
        ) : (
          conferences.map((conf) => {
            const teams = rows.filter((t) => t.conferenceName === conf);
            if (!teams.length) return null;
            if (view === "Conference")
              return (
                <StandingsTable
                  key={conf}
                  title={conf + " Conference"}
                  teams={teams.sort(
                    (a, b) => a.conferenceSequence - b.conferenceSequence,
                  )}
                  favoriteTeam={favorite}
                />
              );
            const wild = view === "Wild Card";
            return (
              <section key={conf} className="flex flex-col gap-4">
                <h2 className="division-title">{conf} Conference</h2>
                {[...new Set(teams.map((t) => t.divisionName))]
                  .sort()
                  .map((name) => {
                    const sorted = teams
                      .filter((t) => t.divisionName === name)
                      .sort((a, b) => a.divisionSequence - b.divisionSequence);
                    return (
                      <StandingsTable
                        key={name}
                        title={name + " Division"}
                        teams={wild ? sorted.slice(0, 3) : sorted}
                        subtitle={wild ? "Automatic playoff berths" : undefined}
                        favoriteTeam={favorite}
                        allowSort={!wild}
                        cutlineAfterIndex={wild ? undefined : 2}
                        cutlineLabel="Top three qualify"
                      />
                    );
                  })}
                {wild && (
                  <StandingsTable
                    title={conf + " Wild Card"}
                    teams={teams
                      .filter((t) => t.wildcardSequence > 0)
                      .sort((a, b) => a.wildcardSequence - b.wildcardSequence)}
                    favoriteTeam={favorite}
                    allowSort={false}
                    cutlineAfterIndex={1}
                    cutlineLabel="Top two qualify"
                  />
                )}
              </section>
            );
          })
        ))}
    </div>
  );
}
