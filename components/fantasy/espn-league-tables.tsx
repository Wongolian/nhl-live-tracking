"use client";

import { useCallback, useMemo, useState } from "react";
import Image from "next/image";
import { ArrowUpDown } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  formatEspnStatValue,
  type EspnFantasyLeagueData,
  type EspnFantasyRosterPlayer,
  type EspnFantasyTeam,
  type EspnStatMeta,
  type EspnStatSplitKey,
} from "@/lib/espn/fantasy";
import { getTeamLogoUrl } from "@/lib/teams";
import { cn } from "@/lib/utils";

const STAT_SPLIT_OPTIONS: { key: EspnStatSplitKey; label: string }[] = [
  { key: "season", label: "Season" },
  { key: "last7", label: "Last 7" },
  { key: "last15", label: "Last 15" },
  { key: "last30", label: "Last 30" },
  { key: "projected", label: "Projections" },
];
export function TeamAvatar({
  logo,
  abbrev,
  name,
  size = "sm",
}: {
  logo: string | null;
  abbrev: string;
  name: string;
  size?: "sm" | "lg";
}) {
  const dim = size === "lg" ? "size-11" : "size-6";
  return (
    <Avatar className={cn(dim, "shrink-0 border border-border/60 bg-muted")}>
      {logo && (
        <AvatarImage src={logo} alt={name} className="object-cover" />
      )}
      <AvatarFallback
        className={cn(
          "font-bold text-foreground",
          size === "lg" ? "text-xs" : "text-[0.5625rem]"
        )}
      >
        {abbrev.slice(0, 3)}
      </AvatarFallback>
    </Avatar>
  );
}

/* -------------------------------------------------------------------------- */
/* ESPN-Style Grouped Standings Table (SKATERS | GOALIES | TOTAL)             */
/* -------------------------------------------------------------------------- */

export function EspnSeasonPointsStandings({
  league,
  selectedTeamId,
  onSelectTeam,
}: {
  league: EspnFantasyLeagueData;
  selectedTeamId: number;
  onSelectTeam: (id: number) => void;
}) {
  const [displayMode, setDisplayMode] = useState<"points" | "raw">("points");
  const [sortBy, setSortBy] = useState<string>("TOT");

  const skaterCats = useMemo(
    () =>
      league.scoringCategories.filter(
        (c) =>
          !c.isGoalie &&
          league.teams.some(
            (t) =>
              t.pointsByStat[c.id] != null || t.valuesByStat[c.id] != null
          )
      ),
    [league]
  );

  const goalieCats = useMemo(
    () =>
      league.scoringCategories.filter(
        (c) =>
          c.isGoalie &&
          league.teams.some(
            (t) =>
              t.pointsByStat[c.id] != null || t.valuesByStat[c.id] != null
          )
      ),
    [league]
  );

  const getCellVal = useCallback(
    (team: EspnFantasyTeam, statId: string): number | null => {
      if (displayMode === "points" && team.pointsByStat[statId] != null) {
        return team.pointsByStat[statId];
      }
      if (team.valuesByStat[statId] != null) {
        return team.valuesByStat[statId];
      }
      return null;
    },
    [displayMode]
  );

  const sortedTeams = useMemo(() => {
    const copy = [...league.teams];
    copy.sort((a, b) => {
      if (sortBy === "TOT") return b.totalPoints - a.totalPoints;
      if (sortBy === "CHG") {
        return (b.pointsDelta ?? -9999) - (a.pointsDelta ?? -9999);
      }
      const va = getCellVal(a, sortBy) ?? -99999;
      const vb = getCellVal(b, sortBy) ?? -99999;
      return vb - va;
    });
    return copy;
  }, [league.teams, sortBy, getCellVal]);

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-col gap-3 border-b border-border/60 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base font-bold tracking-tight">
            {league.leagueFormat === "ROTO"
              ? "Rotisserie Standings"
              : "Season Points Standings"}
          </CardTitle>
          <CardDescription className="text-xs">
            {league.name} • Click any team to view their roster, or click a
            column header to sort.
          </CardDescription>
        </div>

        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={displayMode}
          onValueChange={(val) => {
            if (val === "points" || val === "raw") setDisplayMode(val);
          }}
          className="self-start sm:self-auto"
        >
          <ToggleGroupItem value="points" className="h-7 px-2.5 text-xs font-semibold">
            Fantasy Points
          </ToggleGroupItem>
          <ToggleGroupItem value="raw" className="h-7 px-2.5 text-xs font-semibold">
            Raw Stats
          </ToggleGroupItem>
        </ToggleGroup>
      </CardHeader>

      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              {/* Grouped Super-Header Row (SKATERS | GOALIES | TOTAL) */}
              <TableRow className="border-b border-border/60 bg-muted/30 hover:bg-muted/30">
                <TableHead colSpan={2} className="h-7 pl-4 text-[0.625rem]" />
                {skaterCats.length > 0 && (
                  <TableHead
                    colSpan={skaterCats.length}
                    className="h-7 border-l border-border/60 text-center text-[0.625rem] font-bold uppercase tracking-wider text-muted-foreground"
                  >
                    Skaters
                  </TableHead>
                )}
                {goalieCats.length > 0 && (
                  <TableHead
                    colSpan={goalieCats.length}
                    className="h-7 border-l border-border/60 text-center text-[0.625rem] font-bold uppercase tracking-wider text-muted-foreground"
                  >
                    Goalies
                  </TableHead>
                )}
                <TableHead
                  colSpan={2}
                  className="h-7 border-l border-border/60 pr-4 text-center text-[0.625rem] font-bold uppercase tracking-wider text-muted-foreground"
                >
                  Total
                </TableHead>
              </TableRow>

              {/* Column Header Row */}
              <TableRow className="bg-muted/15">
                <TableHead className="w-10 pl-4 text-[0.6875rem] font-semibold">
                  RK
                </TableHead>
                <TableHead className="min-w-45 text-[0.6875rem] font-semibold">
                  TEAM
                </TableHead>
                {skaterCats.map((c, idx) => (
                  <TableHead
                    key={c.id}
                    className={cn(
                      "px-2 text-right text-[0.6875rem] font-semibold",
                      idx === 0 && "border-l border-border/60"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setSortBy(c.id)}
                      className={cn(
                        "inline-flex cursor-pointer items-center gap-0.5 hover:text-foreground",
                        sortBy === c.id && "text-primary underline"
                      )}
                    >
                      {c.abbrev}
                    </button>
                  </TableHead>
                ))}
                {goalieCats.map((c, idx) => (
                  <TableHead
                    key={c.id}
                    className={cn(
                      "px-2 text-right text-[0.6875rem] font-semibold",
                      idx === 0 && "border-l border-border/60"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setSortBy(c.id)}
                      className={cn(
                        "inline-flex cursor-pointer items-center gap-0.5 hover:text-foreground",
                        sortBy === c.id && "text-primary underline"
                      )}
                    >
                      {c.abbrev}
                    </button>
                  </TableHead>
                ))}
                <TableHead className="border-l border-border/60 px-2.5 text-right text-[0.6875rem] font-bold">
                  <button
                    type="button"
                    onClick={() => setSortBy("TOT")}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-0.5",
                      sortBy === "TOT" ? "text-primary" : "text-foreground"
                    )}
                  >
                    TOT
                    <ArrowUpDown className="size-2.5 opacity-60" />
                  </button>
                </TableHead>
                <TableHead className="px-2.5 pr-4 text-right text-[0.6875rem] font-semibold">
                  <button
                    type="button"
                    onClick={() => setSortBy("CHG")}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-0.5 hover:text-foreground",
                      sortBy === "CHG" && "text-primary"
                    )}
                  >
                    CHG
                  </button>
                </TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {sortedTeams.map((t) => {
                const isSelected = t.id === selectedTeamId;
                return (
                  <TableRow
                    key={t.id}
                    onClick={() => onSelectTeam(t.id)}
                    className={cn(
                      "cursor-pointer transition-colors",
                      isSelected
                        ? "bg-primary/10 hover:bg-primary/15"
                        : "hover:bg-muted/40"
                    )}
                  >
                    <TableCell className="pl-4 text-xs font-bold tabular-nums text-muted-foreground">
                      {t.rank}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <TeamAvatar
                          logo={t.logo}
                          abbrev={t.abbrev}
                          name={t.name}
                        />
                        <span
                          className={cn(
                            "truncate text-xs",
                            isSelected
                              ? "font-bold text-primary"
                              : "font-medium text-foreground"
                          )}
                        >
                          {t.name}
                        </span>
                      </div>
                    </TableCell>

                    {skaterCats.map((c, idx) => {
                      const val = getCellVal(t, c.id);
                      return (
                        <TableCell
                          key={c.id}
                          className={cn(
                            "px-2 text-right text-xs tabular-nums",
                            idx === 0 && "border-l border-border/50",
                            isSelected
                              ? "font-semibold text-foreground"
                              : "text-muted-foreground"
                          )}
                        >
                          {val != null
                            ? formatEspnStatValue(
                                val,
                                displayMode === "points" ? 1 : (c.decimals ?? 0)
                              )
                            : "—"}
                        </TableCell>
                      );
                    })}

                    {goalieCats.map((c, idx) => {
                      const val = getCellVal(t, c.id);
                      return (
                        <TableCell
                          key={c.id}
                          className={cn(
                            "px-2 text-right text-xs tabular-nums",
                            idx === 0 && "border-l border-border/50",
                            isSelected
                              ? "font-semibold text-foreground"
                              : "text-muted-foreground"
                          )}
                        >
                          {val != null
                            ? formatEspnStatValue(
                                val,
                                displayMode === "points" ? 1 : (c.decimals ?? 0)
                              )
                            : "—"}
                        </TableCell>
                      );
                    })}

                    <TableCell className="border-l border-border/50 px-2.5 text-right text-xs font-bold tabular-nums text-foreground">
                      {formatEspnStatValue(t.totalPoints, 1)}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "px-2.5 pr-4 text-right text-xs font-semibold tabular-nums",
                        t.pointsDelta == null || t.pointsDelta === 0
                          ? "text-muted-foreground"
                          : t.pointsDelta > 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                      )}
                    >
                      {t.pointsDelta == null
                        ? t.pointsBack === 0
                          ? "—"
                          : `-${formatEspnStatValue(t.pointsBack, 1)}`
                        : `${t.pointsDelta > 0 ? "+" : ""}${formatEspnStatValue(t.pointsDelta, 1)}`}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/* ESPN-Style My Roster (Team Hero + Neighbors + Separate Skaters & Goalies)  */
/* -------------------------------------------------------------------------- */

export function EspnRosterSectionTable({
  sectionTitle,
  periodLabel,
  players,
  statCols,
  isDark,
  showFantasyPoints,
  isGoalieTable,
}: {
  sectionTitle: string;
  periodLabel: string;
  players: EspnFantasyRosterPlayer[];
  statCols: EspnStatMeta[];
  isDark: boolean;
  showFantasyPoints: boolean;
  isGoalieTable: boolean;
}) {
  const activePlayers = players.filter((p) => p.slotGroup === "active");
  const reservePlayers = players.filter((p) => p.slotGroup !== "active");

  // Compute Active Starters totals row
  const totalsByStat: Record<string, number> = {};
  let totalFpts = 0;
  let hasFpts = false;
  for (const p of activePlayers) {
    const split = p.statSplits[periodLabel as EspnStatSplitKey] ?? p.statSplits.season;
    for (const c of statCols) {
      const val = split.stats[c.id];
      if (typeof val === "number") {
        totalsByStat[c.id] = (totalsByStat[c.id] ?? 0) + val;
      }
    }
    if (split.fantasyPoints != null) {
      totalFpts += split.fantasyPoints;
      hasFpts = true;
    }
  }

  const periodTitle =
    STAT_SPLIT_OPTIONS.find((o) => o.key === periodLabel)?.label ?? "Season";

  const renderPlayerRow = (p: EspnFantasyRosterPlayer) => {
    const split =
      p.statSplits[periodLabel as EspnStatSplitKey] ?? p.statSplits.season;
    const logo = p.nhlTeamAbbrev
      ? getTeamLogoUrl(p.nhlTeamAbbrev, isDark ? "dark" : "light")
      : null;

    return (
      <TableRow
        key={`${p.espnId}-${p.lineupSlot}`}
        className={cn(p.slotGroup !== "active" && "bg-muted/10")}
      >
        <TableCell className="w-14 pl-4">
          <Badge
            variant={
              p.slotGroup === "active"
                ? "secondary"
                : p.slotGroup === "ir"
                  ? "destructive"
                  : "outline"
            }
            className="h-5 min-w-10 justify-center px-1.5 text-[0.625rem] font-bold"
          >
            {p.lineupSlot}
          </Badge>
        </TableCell>
        <TableCell className="min-w-48.75">
          <div className="flex items-center gap-2.5">
            <Avatar className="size-8 shrink-0 border border-border/60 bg-muted">
              {p.headshotUrl && (
                <AvatarImage
                  src={p.headshotUrl}
                  alt={p.fullName}
                  className="object-cover"
                />
              )}
              <AvatarFallback className="text-[0.625rem] font-bold">
                {p.nhlTeamAbbrev ?? p.position}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-xs font-semibold text-foreground">
                  {p.fullName}
                </span>
                {p.injuryStatus && (
                  <Badge
                    variant="outline"
                    className="h-4 border-destructive/40 bg-destructive/10 px-1 text-[0.5625rem] font-bold text-destructive"
                  >
                    {p.injuryStatus}
                  </Badge>
                )}
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-[0.6875rem] text-muted-foreground">
                {logo && p.nhlTeamAbbrev && (
                  <Image
                    src={logo}
                    alt={p.nhlTeamAbbrev}
                    width={14}
                    height={14}
                    className="size-3.5 shrink-0 object-contain"
                  />
                )}
                <span className="font-medium">{p.nhlTeamAbbrev ?? "FA"}</span>
                <span>•</span>
                <span>{p.position}</span>
              </div>
            </div>
          </div>
        </TableCell>

        {statCols.map((c, idx) => {
          const val = split.stats[c.id];
          return (
            <TableCell
              key={c.id}
              className={cn(
                "px-2 text-right text-xs tabular-nums",
                idx === 0 && "border-l border-border/50",
                c.id === "13" || c.id === "1"
                  ? "font-semibold text-foreground"
                  : "text-muted-foreground"
              )}
            >
              {val != null
                ? formatEspnStatValue(val, c.decimals ?? 0)
                : "—"}
            </TableCell>
          );
        })}

        <TableCell className="border-l border-border/50 px-2.5 text-right text-xs tabular-nums text-muted-foreground">
          {p.percentOwned != null ? `${p.percentOwned.toFixed(1)}%` : "—"}
        </TableCell>

        {showFantasyPoints && (
          <TableCell className="border-l border-border/50 px-2.5 pr-4 text-right text-xs font-bold tabular-nums text-primary">
            {split.fantasyPoints != null
              ? formatEspnStatValue(split.fantasyPoints, 1)
              : "—"}
          </TableCell>
        )}
      </TableRow>
    );
  };

  if (players.length === 0) return null;

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              {/* Grouped Super-Header */}
              <TableRow className="border-b border-border/60 bg-muted/30 hover:bg-muted/30">
                <TableHead
                  colSpan={2}
                  className="h-7 pl-4 text-[0.625rem] font-bold uppercase tracking-wider text-foreground"
                >
                  {sectionTitle}
                </TableHead>
                <TableHead
                  colSpan={statCols.length}
                  className="h-7 border-l border-border/60 text-center text-[0.625rem] font-bold uppercase tracking-wider text-muted-foreground"
                >
                  {periodTitle} {isGoalieTable ? "Goalies" : "Skaters"}
                </TableHead>
                <TableHead className="h-7 border-l border-border/60 text-center text-[0.625rem] font-bold uppercase tracking-wider text-muted-foreground">
                  Research
                </TableHead>
                {showFantasyPoints && (
                  <TableHead className="h-7 border-l border-border/60 pr-4 text-center text-[0.625rem] font-bold uppercase tracking-wider text-muted-foreground">
                    Total
                  </TableHead>
                )}
              </TableRow>

              {/* Column Header */}
              <TableRow className="bg-muted/15">
                <TableHead className="w-14 pl-4 text-[0.6875rem] font-semibold">
                  SLOT
                </TableHead>
                <TableHead className="text-[0.6875rem] font-semibold">
                  PLAYER
                </TableHead>
                {statCols.map((c, idx) => (
                  <TableHead
                    key={c.id}
                    className={cn(
                      "px-2 text-right text-[0.6875rem] font-semibold",
                      idx === 0 && "border-l border-border/60"
                    )}
                  >
                    {c.abbrev}
                  </TableHead>
                ))}
                <TableHead className="border-l border-border/60 px-2.5 text-right text-[0.6875rem] font-semibold">
                  %ROST
                </TableHead>
                {showFantasyPoints && (
                  <TableHead className="border-l border-border/60 px-2.5 pr-4 text-right text-[0.6875rem] font-bold text-primary">
                    FPTS
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>

            <TableBody>
              {activePlayers.map(renderPlayerRow)}

              {/* Active Starters TOTALS divider row (just like ESPN) */}
              {activePlayers.length > 0 && (
                <TableRow className="border-y border-border bg-muted/45 font-bold hover:bg-muted/45">
                  <TableCell colSpan={2} className="pl-4 text-right text-[0.6875rem] uppercase tracking-wider text-muted-foreground">
                    Active Totals
                  </TableCell>
                  {statCols.map((c, idx) => {
                    const isRateStat = c.id === "10" || c.id === "11";
                    const val = totalsByStat[c.id];
                    return (
                      <TableCell
                        key={c.id}
                        className={cn(
                          "px-2 text-right text-xs font-bold tabular-nums text-foreground",
                          idx === 0 && "border-l border-border/60"
                        )}
                      >
                        {isRateStat || val == null
                          ? "—"
                          : formatEspnStatValue(val, c.decimals ?? 0)}
                      </TableCell>
                    );
                  })}
                  <TableCell className="border-l border-border/60" />
                  {showFantasyPoints && (
                    <TableCell className="border-l border-border/60 px-2.5 pr-4 text-right text-xs font-bold tabular-nums text-primary">
                      {hasFpts ? formatEspnStatValue(totalFpts, 1) : "—"}
                    </TableCell>
                  )}
                </TableRow>
              )}

              {reservePlayers.map(renderPlayerRow)}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

