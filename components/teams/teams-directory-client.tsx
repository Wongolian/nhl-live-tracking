"use client";

import { useMemo, useState, ViewTransition } from "react";
import Link from "next/link";
import { Search, Star, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TeamLogoBadge } from "@/components/ui/team-logo-badge";
import { setStoredFavoriteTeam, useFavoriteTeam } from "@/lib/favorites";
import type { NhlStandingsTeam } from "@/lib/nhl";
import { getAllTeams, getTeamBarColor, type NhlTeam } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";

const DIVISIONS: {
  name: NhlTeam["division"];
  conference: NhlTeam["conference"];
}[] = [
  { name: "Atlantic", conference: "Eastern" },
  { name: "Metropolitan", conference: "Eastern" },
  { name: "Central", conference: "Western" },
  { name: "Pacific", conference: "Western" },
];

const ALL_TEAMS = getAllTeams();

export function TeamsDirectoryClient({
  standings,
}: {
  standings: NhlStandingsTeam[];
}) {
  const isDark = useIsDarkTheme();
  const favoriteTeam = useFavoriteTeam();
  const [query, setQuery] = useState("");
  const [conference, setConference] = useState<"all" | "Eastern" | "Western">(
    "all"
  );

  const standingsMap = useMemo(() => {
    const map = new Map<string, NhlStandingsTeam>();
    for (const row of standings) {
      const code = row.teamAbbrev.default?.toUpperCase();
      if (code) map.set(code, row);
    }
    return map;
  }, [standings]);

  const isSearching = query.trim().length > 0;

  const filteredDivisions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DIVISIONS.filter(
      (div) => conference === "all" || div.conference === conference
    )
      .map((div) => {
        const teams = ALL_TEAMS.filter((t) => {
          if (t.division !== div.name) return false;
          if (!q) return true;
          return (
            t.fullName.toLowerCase().includes(q) ||
            t.abbrev.toLowerCase().includes(q) ||
            t.division.toLowerCase().includes(q)
          );
        }).sort((a, b) => {
          const sa = standingsMap.get(a.abbrev);
          const sb = standingsMap.get(b.abbrev);
          if (sa && sb) return sa.divisionSequence - sb.divisionSequence;
          return a.fullName.localeCompare(b.fullName);
        });
        return { ...div, teams };
      })
      .filter((d) => d.teams.length > 0);
  }, [query, conference, standingsMap]);

  return (
    <div className="mx-auto w-full max-w-360 space-y-6 px-3 sm:px-5 lg:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            NHL Teams
          </h1>
          <p className="text-xs text-muted-foreground">
            Ranked top to bottom in each division — click any club for stats,
            roster, and schedule
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search teams…"
              aria-label="Search NHL teams"
              className="h-8 pl-8 pr-7 text-xs"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
                className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <Tabs
            value={conference}
            onValueChange={(v) =>
              setConference(v as "all" | "Eastern" | "Western")
            }
          >
            <TabsList>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="Eastern">East</TabsTrigger>
              <TabsTrigger value="Western">West</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </div>

      {filteredDivisions.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">
          No NHL teams match &ldquo;{query}&rdquo;.
        </Card>
      ) : (
        <div
          className={cn(
            "grid grid-cols-1 gap-5 md:grid-cols-2",
            conference === "all" && "2xl:grid-cols-4"
          )}
        >
          {filteredDivisions.map((div) => (
            <Card key={div.name} className="overflow-hidden">
              <CardHeader className="flex-row items-center justify-between gap-2 px-4 pt-3.5 pb-2.5">
                <div>
                  <CardTitle className="text-sm font-bold">
                    {div.name} Division
                  </CardTitle>
                </div>
                <Badge variant="secondary" className="text-[0.625rem]">
                  {div.conference}
                </Badge>
              </CardHeader>

              <Separator />

              {/* Compact column labels */}
              <div className="grid grid-cols-[20px_1fr_auto_auto_28px] items-center gap-2 border-b border-border bg-muted/35 px-3.5 py-1.5 text-[0.625rem] font-semibold uppercase tracking-wider text-muted-foreground">
                <span className="text-center">#</span>
                <span>Team</span>
                <span className="text-right">W-L-OT</span>
                <span className="w-9 text-right">PTS</span>
                <span className="sr-only">Favorite</span>
              </div>

              <CardContent className="p-0">
                <div className="divide-y divide-border/70">
                  {div.teams.map((team, idx) => {
                    const standing = standingsMap.get(team.abbrev);
                    const isFav = favoriteTeam === team.abbrev;
                    const barColor = getTeamBarColor(team.abbrev, isDark);
                    const rank = standing?.divisionSequence ?? idx + 1;
                    const showTop3Cutline = !isSearching && idx === 2;

                    return (
                      <div
                        key={team.abbrev}
                        className={cn(
                          "group relative grid grid-cols-[20px_1fr_auto_auto_28px] items-center gap-2 px-3.5 py-2.5 transition-colors hover:bg-accent/55",
                          isFav && "bg-primary/6 hover:bg-primary/10",
                          showTop3Cutline &&
                            "border-b-2 border-dashed border-primary/55"
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className="absolute inset-y-0 left-0 w-1"
                          style={{ backgroundColor: barColor }}
                        />

                        <span
                          className={cn(
                            "text-center text-xs tabular-nums",
                            rank <= 3
                              ? "font-bold text-foreground"
                              : "font-medium text-muted-foreground"
                          )}
                        >
                          {rank}
                        </span>

                        <Link
                          href={`/teams/${team.abbrev}`}
                          prefetch={true}
                          transitionTypes={["nav-forward"]}
                          className="flex min-w-0 items-center gap-2.5"
                        >
                          <ViewTransition
                            name={`team-crest-${team.abbrev}`}
                            share="morph"
                            default="none"
                          >
                            <TeamLogoBadge
                              abbrev={team.abbrev}
                              size="sm"
                              alt={team.fullName}
                              className="group-hover:scale-105"
                            />
                          </ViewTransition>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-bold leading-tight text-foreground group-hover:text-primary">
                              {team.commonName}
                            </div>
                            <div className="truncate text-[0.625rem] leading-tight text-muted-foreground">
                              {team.placeName}
                              {standing && (
                                <span
                                  className={cn(
                                    "ml-1.5 font-semibold tabular-nums",
                                    standing.goalDifferential > 0
                                      ? "text-success"
                                      : standing.goalDifferential < 0
                                        ? "text-destructive"
                                        : ""
                                  )}
                                >
                                  {standing.goalDifferential > 0
                                    ? `+${standing.goalDifferential}`
                                    : standing.goalDifferential}
                                </span>
                              )}
                            </div>
                          </div>
                        </Link>

                        <span className="text-right text-xs font-medium tabular-nums text-muted-foreground">
                          {standing
                            ? `${standing.wins}-${standing.losses}-${standing.otLosses}`
                            : "—"}
                        </span>

                        <span className="w-9 text-right text-sm font-extrabold tabular-nums text-foreground">
                          {standing ? standing.points : "—"}
                        </span>

                        <button
                          type="button"
                          onClick={() =>
                            setStoredFavoriteTeam(isFav ? null : team.abbrev)
                          }
                          aria-pressed={isFav}
                          aria-label={
                            isFav
                              ? `Remove ${team.fullName} as favorite`
                              : `Set ${team.fullName} as favorite`
                          }
                          className={cn(
                            "inline-flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors",
                            isFav
                              ? "bg-primary/12 text-primary"
                              : "text-muted-foreground/45 hover:bg-accent hover:text-foreground"
                          )}
                        >
                          <Star
                            className={cn("size-3.5", isFav && "fill-current")}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
