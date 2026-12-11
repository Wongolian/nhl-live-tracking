"use client";

import { useMemo, useState } from "react";
import { AlertCircle, CalendarDays, Loader2 } from "lucide-react";
import useSWR from "swr";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CompactCalendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { standingsKey } from "@/lib/cacheKeys";
import { useFavoriteTeam } from "@/lib/favorites";
import { jsonFetcher } from "@/lib/fetcher";
import { formatSlateHeading } from "@/lib/game-helpers";
import type { NhlStandingsResponse, NhlStandingsTeam } from "@/lib/nhl";
import { StandingsTable } from "./standings-table";

export function StandingsClient() {
  const favoriteTeam = useFavoriteTeam();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);

  const { data, error, isValidating } = useSWR<NhlStandingsResponse>(
    standingsKey(selectedDate),
    jsonFetcher,
    {
      revalidateOnFocus: false,
      dedupingInterval: 30000,
    }
  );

  const standings = useMemo(() => data?.standings ?? [], [data?.standings]);
  const activeDate = selectedDate ?? standings[0]?.date ?? null;

  const grouped = useMemo(() => {
    const byDiv = (name: string) =>
      standings
        .filter((t) => t.divisionName === name)
        .sort((a, b) => a.divisionSequence - b.divisionSequence);

    const byConf = (name: string) =>
      standings
        .filter((t) => t.conferenceName === name)
        .sort((a, b) => a.conferenceSequence - b.conferenceSequence);

    const wildCardFor = (confName: string) =>
      standings
        .filter((t) => t.conferenceName === confName && t.wildcardSequence > 0)
        .sort((a, b) => a.wildcardSequence - b.wildcardSequence);

    return {
      atlantic: byDiv("Atlantic"),
      metropolitan: byDiv("Metropolitan"),
      central: byDiv("Central"),
      pacific: byDiv("Pacific"),
      eastern: byConf("Eastern"),
      western: byConf("Western"),
      eastWildCard: wildCardFor("Eastern"),
      westWildCard: wildCardFor("Western"),
      league: [...standings].sort(
        (a, b) => a.leagueSequence - b.leagueSequence
      ),
    };
  }, [standings]);

  if (error && standings.length === 0) {
    return (
      <div className="mx-auto w-full max-w-2xl px-3 sm:px-5">
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Unable to load standings</AlertTitle>
          <AlertDescription>
            Could not load NHL standings for {selectedDate ?? "today"}.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const renderWildCardConference = (
    conferenceLabel: string,
    div1Name: string,
    div1Teams: NhlStandingsTeam[],
    div2Name: string,
    div2Teams: NhlStandingsTeam[],
    wildCardTeams: NhlStandingsTeam[]
  ) => (
    <section className="space-y-4">
      <h2 className="text-base font-bold tracking-tight text-foreground">
        {conferenceLabel} Conference
      </h2>
      <div className="space-y-4">
        <StandingsTable
          title={`${div1Name} Division — Top 3`}
          subtitle="Automatic playoff berths"
          teams={div1Teams.slice(0, 3)}
          favoriteTeam={favoriteTeam}
          allowSort={false}
        />
        <StandingsTable
          title={`${div2Name} Division — Top 3`}
          subtitle="Automatic playoff berths"
          teams={div2Teams.slice(0, 3)}
          favoriteTeam={favoriteTeam}
          allowSort={false}
        />
        <StandingsTable
          title={`${conferenceLabel} Wild Card`}
          subtitle="Top 2 advance"
          teams={wildCardTeams}
          favoriteTeam={favoriteTeam}
          cutlineAfterIndex={1}
          cutlineLabel="Wild Card playoff cutline (top 2 qualify)"
          allowSort={false}
        />
      </div>
    </section>
  );

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-6 px-3 sm:px-5 lg:px-6">
      {/* Header row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              NHL Standings
            </h1>
            {isValidating && (
              <Badge variant="muted" className="gap-1">
                <Loader2 className="size-3 animate-spin" />
                Updating
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {activeDate
              ? `As of ${formatSlateHeading(activeDate)}`
              : "Current regular season standings"}{" "}
            • Click any team to open its hub
          </p>
        </div>

        <div className="flex items-center gap-2">
          {selectedDate && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setSelectedDate(null)}
            >
              Current
            </Button>
          )}
          <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
            <PopoverTrigger asChild>
              <Button type="button" variant="outline" size="sm" className="gap-1.5">
                <CalendarDays className="size-4" />
                <span>{selectedDate ?? "Pick date"}</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-auto p-3">
              <CompactCalendar
                selectedIsoDate={activeDate}
                todayIsoDate={selectedDate ? null : standings[0]?.date}
                onSelectDate={(iso) => {
                  setSelectedDate(iso);
                  setCalendarOpen(false);
                }}
                onJumpToday={() => {
                  setSelectedDate(null);
                  setCalendarOpen(false);
                }}
              />
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {/* View tabs */}
      <Tabs defaultValue="wildcard" className="space-y-5">
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="wildcard">Wild Card</TabsTrigger>
          <TabsTrigger value="division">Division</TabsTrigger>
          <TabsTrigger value="conference">Conference</TabsTrigger>
          <TabsTrigger value="league">League</TabsTrigger>
        </TabsList>

        <TabsContent value="wildcard" className="space-y-8">
          {renderWildCardConference(
            "Eastern",
            "Atlantic",
            grouped.atlantic,
            "Metropolitan",
            grouped.metropolitan,
            grouped.eastWildCard
          )}
          {renderWildCardConference(
            "Western",
            "Central",
            grouped.central,
            "Pacific",
            grouped.pacific,
            grouped.westWildCard
          )}
        </TabsContent>

        <TabsContent value="division" className="space-y-5">
          <StandingsTable
            title="Atlantic Division"
            subtitle="Eastern Conference"
            teams={grouped.atlantic}
            favoriteTeam={favoriteTeam}
            cutlineAfterIndex={2}
            cutlineLabel="Top 3 clinch automatic division berth"
          />
          <StandingsTable
            title="Metropolitan Division"
            subtitle="Eastern Conference"
            teams={grouped.metropolitan}
            favoriteTeam={favoriteTeam}
            cutlineAfterIndex={2}
            cutlineLabel="Top 3 clinch automatic division berth"
          />
          <StandingsTable
            title="Central Division"
            subtitle="Western Conference"
            teams={grouped.central}
            favoriteTeam={favoriteTeam}
            cutlineAfterIndex={2}
            cutlineLabel="Top 3 clinch automatic division berth"
          />
          <StandingsTable
            title="Pacific Division"
            subtitle="Western Conference"
            teams={grouped.pacific}
            favoriteTeam={favoriteTeam}
            cutlineAfterIndex={2}
            cutlineLabel="Top 3 clinch automatic division berth"
          />
        </TabsContent>

        <TabsContent value="conference" className="space-y-5">
          <StandingsTable
            title="Eastern Conference"
            subtitle="16 teams"
            teams={grouped.eastern}
            favoriteTeam={favoriteTeam}
          />
          <StandingsTable
            title="Western Conference"
            subtitle="16 teams"
            teams={grouped.western}
            favoriteTeam={favoriteTeam}
          />
        </TabsContent>

        <TabsContent value="league">
          <StandingsTable
            title="NHL League Standings"
            subtitle="All 32 teams — Presidents' Trophy race"
            teams={grouped.league}
            favoriteTeam={favoriteTeam}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
