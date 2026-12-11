"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { StatComparisonBar } from "@/components/ui/stat-comparison-bar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  formatGaa,
  formatPlusMinus,
  formatSavePct,
  parseToiSeconds,
} from "@/lib/formatters";
import type {
  NhlLandingResponse,
  NhlMatchupGoalieTeam,
  NhlSeasonSkaterStat,
  NhlTeamSummary,
} from "@/lib/nhl";
import { getTeamBarColor, getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";

type RosterSortKey =
  | "gamesPlayed"
  | "goals"
  | "assists"
  | "points"
  | "plusMinus"
  | "pim"
  | "powerPlayGoals"
  | "gameWinningGoals"
  | "shots"
  | "blockedShots"
  | "hits"
  | "avgTimeOnIce";

const ROSTER_COLUMNS: { key: RosterSortKey; label: string }[] = [
  { key: "gamesPlayed", label: "GP" },
  { key: "goals", label: "G" },
  { key: "assists", label: "A" },
  { key: "points", label: "P" },
  { key: "plusMinus", label: "+/-" },
  { key: "pim", label: "PIM" },
  { key: "powerPlayGoals", label: "PPG" },
  { key: "gameWinningGoals", label: "GWG" },
  { key: "shots", label: "S" },
  { key: "blockedShots", label: "BLK" },
  { key: "hits", label: "HITS" },
  { key: "avgTimeOnIce", label: "TOI/GP" },
];

function getRosterStatValue(
  player: NhlSeasonSkaterStat,
  key: RosterSortKey
): number {
  if (key === "avgTimeOnIce") return parseToiSeconds(player.avgTimeOnIce);
  return Number(player[key] ?? 0);
}

function SeasonRosterTable({ skaters }: { skaters: NhlSeasonSkaterStat[] }) {
  const [sortKey, setSortKey] = useState<RosterSortKey>("points");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const sortedSkaters = useMemo(() => {
    const dir = sortDir === "asc" ? 1 : -1;
    return [...skaters].sort((a, b) => {
      const diff = getRosterStatValue(a, sortKey) - getRosterStatValue(b, sortKey);
      if (diff !== 0) return diff * dir;
      return (b.points ?? 0) - (a.points ?? 0);
    });
  }, [skaters, sortKey, sortDir]);

  const handleSort = (key: RosterSortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="pl-4 pr-2">#</TableHead>
          <TableHead className="sticky left-0 z-10 bg-card/95 pr-2 backdrop-blur-xs">
            Player
          </TableHead>
          <TableHead className="text-center">POS</TableHead>
          {ROSTER_COLUMNS.map((col, idx) => {
            const isActive = sortKey === col.key;
            return (
              <TableHead
                key={col.key}
                aria-sort={
                  isActive
                    ? sortDir === "asc"
                      ? "ascending"
                      : "descending"
                    : "none"
                }
                className={cn(
                  "px-1.5 text-right",
                  idx === ROSTER_COLUMNS.length - 1 && "pr-4"
                )}
              >
                <button
                  type="button"
                  onClick={() => handleSort(col.key)}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-0.5 rounded px-1 py-0.5 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isActive
                      ? "font-semibold text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span>{col.label}</span>
                  {isActive &&
                    (sortDir === "desc" ? (
                      <ArrowDown className="size-3" />
                    ) : (
                      <ArrowUp className="size-3" />
                    ))}
                </button>
              </TableHead>
            );
          })}
        </TableRow>
      </TableHeader>

      <TableBody>
        {sortedSkaters.map((p) => (
          <TableRow key={p.playerId}>
            <TableCell className="pl-4 pr-2 text-muted-foreground">
              {p.sweaterNumber ?? "—"}
            </TableCell>
            <TableCell className="sticky left-0 z-10 max-w-[150px] truncate bg-card/95 pr-2 font-medium text-foreground backdrop-blur-xs">
              {p.name?.default}
            </TableCell>
            <TableCell className="text-center text-muted-foreground">
              {p.position ?? "—"}
            </TableCell>
            <TableCell className="px-1.5 text-right text-muted-foreground">
              {p.gamesPlayed ?? 0}
            </TableCell>
            <TableCell className="px-1.5 text-right text-foreground">
              {p.goals ?? 0}
            </TableCell>
            <TableCell className="px-1.5 text-right text-foreground">
              {p.assists ?? 0}
            </TableCell>
            <TableCell className="px-1.5 text-right font-semibold text-foreground">
              {p.points ?? 0}
            </TableCell>
            <TableCell className="px-1.5 text-right text-muted-foreground">
              {formatPlusMinus(p.plusMinus)}
            </TableCell>
            <TableCell className="px-1.5 text-right text-muted-foreground">
              {p.pim ?? 0}
            </TableCell>
            <TableCell className="px-1.5 text-right text-muted-foreground">
              {p.powerPlayGoals ?? 0}
            </TableCell>
            <TableCell className="px-1.5 text-right text-muted-foreground">
              {p.gameWinningGoals ?? 0}
            </TableCell>
            <TableCell className="px-1.5 text-right text-muted-foreground">
              {p.shots ?? 0}
            </TableCell>
            <TableCell className="px-1.5 text-right text-muted-foreground">
              {p.blockedShots ?? 0}
            </TableCell>
            <TableCell className="px-1.5 text-right text-muted-foreground">
              {p.hits ?? 0}
            </TableCell>
            <TableCell className="pl-1.5 pr-4 text-right text-muted-foreground">
              {p.avgTimeOnIce ?? "—"}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function TeamGoalieBlock({
  team,
  block,
  isDark,
}: {
  team?: NhlTeamSummary | null;
  block?: NhlMatchupGoalieTeam;
  isDark: boolean;
}) {
  if (!block) return null;
  const totals = block.teamTotals;
  const leaders = block.leaders ?? [];
  const logo =
    getTeamLogoUrl(team?.abbrev, isDark ? "dark" : "light") || team?.logo;

  return (
    <div className="space-y-3">
      <div className="space-y-2 text-xs sm:grid sm:grid-cols-[1fr_repeat(4,minmax(56px,auto))] sm:items-center sm:gap-2 sm:space-y-0">
        <div className="flex min-w-0 items-center gap-2">
          {logo && (
            <Image
              src={logo}
              alt={team?.abbrev ?? ""}
              width={22}
              height={22}
              unoptimized
              className="size-5.5 shrink-0 object-contain"
            />
          )}
          <span className="truncate font-semibold text-foreground">
            {team?.commonName?.default ?? team?.abbrev}
          </span>
        </div>

        <div className="grid grid-cols-4 gap-1 rounded-xl bg-muted/60 px-2 py-1.5 text-center sm:contents sm:bg-transparent sm:p-0">
          <div className="text-center">
            <div className="font-bold tabular-nums text-foreground">
              {totals?.record ?? "—"}
            </div>
            <div className="text-[10px] text-muted-foreground">W-L-OT</div>
          </div>
          <div className="text-center">
            <div className="font-bold tabular-nums text-foreground">
              {formatGaa(totals?.gaa)}
            </div>
            <div className="text-[10px] text-muted-foreground">GAA</div>
          </div>
          <div className="text-center">
            <div className="font-bold tabular-nums text-foreground">
              {formatSavePct(totals?.savePctg)}
            </div>
            <div className="text-[10px] text-muted-foreground">SV%</div>
          </div>
          <div className="text-center">
            <div className="font-bold tabular-nums text-foreground">
              {totals?.shutouts ?? 0}
            </div>
            <div className="text-[10px] text-muted-foreground">SO</div>
          </div>
        </div>
      </div>

      <div className="space-y-2.5 sm:space-y-2 sm:pl-1">
        {leaders.map((g) => (
          <div
            key={g.playerId}
            className="space-y-1.5 text-xs sm:grid sm:grid-cols-[1fr_repeat(4,minmax(56px,auto))] sm:items-center sm:gap-2 sm:space-y-0"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <Avatar className="size-8 shrink-0">
                <AvatarImage
                  src={g.headshot}
                  alt={g.name?.default ?? ""}
                  className="object-cover"
                />
                <AvatarFallback>{team?.abbrev}</AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <div className="truncate font-medium text-foreground">
                  {g.name?.default}
                </div>
                <div className="text-[11px] tabular-nums text-muted-foreground">
                  #{g.sweaterNumber ?? "—"}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1 rounded-xl bg-muted/40 px-2 py-1.5 text-center sm:contents sm:bg-transparent sm:p-0">
              <div className="text-center">
                <div className="font-medium tabular-nums text-foreground">
                  {g.record ?? "—"}
                </div>
                <div className="text-[10px] text-muted-foreground sm:hidden">
                  W-L-OT
                </div>
              </div>
              <div className="text-center">
                <div className="font-medium tabular-nums text-foreground">
                  {formatGaa(g.gaa)}
                </div>
                <div className="text-[10px] text-muted-foreground sm:hidden">
                  GAA
                </div>
              </div>
              <div className="text-center">
                <div className="font-medium tabular-nums text-foreground">
                  {formatSavePct(g.savePctg)}
                </div>
                <div className="text-[10px] text-muted-foreground sm:hidden">
                  SV%
                </div>
              </div>
              <div className="text-center">
                <div className="font-medium tabular-nums text-foreground">
                  {g.shutouts ?? 0}
                </div>
                <div className="text-[10px] text-muted-foreground sm:hidden">
                  SO
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

interface MatchupPreviewProps {
  landing: NhlLandingResponse;
  awayTeam?: NhlTeamSummary | null;
  homeTeam?: NhlTeamSummary | null;
  compactRoster?: boolean;
}

export function MatchupPreview({
  landing,
  awayTeam,
  homeTeam,
  compactRoster = false,
}: MatchupPreviewProps) {
  const isDark = useIsDarkTheme();
  const awayColor = getTeamBarColor(awayTeam?.abbrev, isDark);
  const homeColor = getTeamBarColor(homeTeam?.abbrev, isDark);

  const skaterLeaders = landing.matchup?.skaterComparison?.leaders ?? [];
  const contextLabel =
    landing.matchup?.skaterComparison?.contextLabel?.replaceAll("_", " ") ??
    "Recent";
  const goalieComp = landing.matchup?.goalieComparison;
  const seasonSkaters = useMemo(
    () => landing.skaterSeasonStats?.skaters ?? [],
    [landing.skaterSeasonStats?.skaters]
  );

  const awayKey = String(awayTeam?.id ?? "away");
  const homeKey = String(homeTeam?.id ?? "home");
  const [rosterTab, setRosterTab] = useState(awayKey);

  const awaySkaters = useMemo(
    () =>
      seasonSkaters
        .filter((s) => s.teamId === awayTeam?.id)
        .sort((a, b) => (b.points ?? 0) - (a.points ?? 0)),
    [seasonSkaters, awayTeam?.id]
  );
  const homeSkaters = useMemo(
    () =>
      seasonSkaters
        .filter((s) => s.teamId === homeTeam?.id)
        .sort((a, b) => (b.points ?? 0) - (a.points ?? 0)),
    [seasonSkaters, homeTeam?.id]
  );

  return (
    <div className="space-y-4">
      {/* Players to Watch */}
      {skaterLeaders.length > 0 && (
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-2 pb-3">
            <div>
              <CardTitle>Players to watch</CardTitle>
              <CardDescription className="mt-0.5 capitalize">
                {contextLabel}
              </CardDescription>
            </div>
            <Badge variant="secondary">
              {awayTeam?.abbrev} vs {homeTeam?.abbrev}
            </Badge>
          </CardHeader>

          <Separator />

          <CardContent className="space-y-4 pt-4">
            {skaterLeaders.map((row) => {
              const awayL = row.awayLeader;
              const homeL = row.homeLeader;
              const awayVal = Number(awayL?.value ?? 0);
              const homeVal = Number(homeL?.value ?? 0);

              return (
                <div key={row.category} className="space-y-2">
                  <div className="text-center text-xs font-medium capitalize text-muted-foreground sm:hidden">
                    {row.category}
                  </div>

                  <div className="grid grid-cols-2 items-center gap-2 sm:grid-cols-[1fr_auto_1fr] sm:gap-4">
                    <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
                      <Avatar className="size-8 shrink-0 sm:size-10">
                        <AvatarImage
                          src={awayL?.headshot}
                          alt={awayL?.name?.default ?? ""}
                          className="object-cover"
                        />
                        <AvatarFallback>{awayTeam?.abbrev}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        {awayL?.firstName?.default && (
                          <div className="truncate text-[11px] leading-tight text-muted-foreground">
                            {awayL.firstName.default}
                          </div>
                        )}
                        <div className="truncate text-xs font-semibold leading-tight text-foreground sm:text-sm">
                          {awayL?.lastName?.default ?? awayL?.name?.default}
                        </div>
                        <div className="truncate text-[10px] text-muted-foreground sm:text-[11px]">
                          #{awayL?.sweaterNumber ?? "—"} •{" "}
                          {awayL?.positionCode ?? awayTeam?.abbrev}
                        </div>
                      </div>
                      <span className="ml-auto shrink-0 text-base font-bold tabular-nums text-foreground sm:text-xl">
                        {awayVal}
                      </span>
                    </div>

                    <span className="hidden px-2 text-center text-xs font-medium capitalize text-muted-foreground sm:inline">
                      {row.category}
                    </span>

                    <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
                      <span className="mr-auto shrink-0 text-base font-bold tabular-nums text-foreground sm:text-xl">
                        {homeVal}
                      </span>
                      <div className="min-w-0 flex-1 text-right">
                        {homeL?.firstName?.default && (
                          <div className="truncate text-[11px] leading-tight text-muted-foreground">
                            {homeL.firstName.default}
                          </div>
                        )}
                        <div className="truncate text-xs font-semibold leading-tight text-foreground sm:text-sm">
                          {homeL?.lastName?.default ?? homeL?.name?.default}
                        </div>
                        <div className="truncate text-[10px] text-muted-foreground sm:text-[11px]">
                          #{homeL?.sweaterNumber ?? "—"} •{" "}
                          {homeL?.positionCode ?? homeTeam?.abbrev}
                        </div>
                      </div>
                      <Avatar className="size-8 shrink-0 sm:size-10">
                        <AvatarImage
                          src={homeL?.headshot}
                          alt={homeL?.name?.default ?? ""}
                          className="object-cover"
                        />
                        <AvatarFallback>{homeTeam?.abbrev}</AvatarFallback>
                      </Avatar>
                    </div>
                  </div>

                  <StatComparisonBar
                    awayValue={awayVal}
                    homeValue={homeVal}
                    awayColor={awayColor}
                    homeColor={homeColor}
                  />
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Goaltending Comparison */}
      {goalieComp && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Goaltending</CardTitle>
            <CardDescription>Regular season leaders</CardDescription>
          </CardHeader>
          <Separator />
          <CardContent className="space-y-4 pt-4">
            <TeamGoalieBlock
              team={awayTeam}
              block={goalieComp.awayTeam}
              isDark={isDark}
            />
            <Separator />
            <TeamGoalieBlock
              team={homeTeam}
              block={goalieComp.homeTeam}
              isDark={isDark}
            />
          </CardContent>
        </Card>
      )}

      {/* Season Skater Stats */}
      {seasonSkaters.length > 0 &&
        (compactRoster ? (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {[
              {
                label: `${awayTeam?.abbrev} top skaters (season)`,
                list: awaySkaters.slice(0, 6),
              },
              {
                label: `${homeTeam?.abbrev} top skaters (season)`,
                list: homeSkaters.slice(0, 6),
              },
            ].map((group) => (
              <Card key={group.label} className="min-w-0 overflow-hidden">
                <CardHeader className="px-3.5 pt-3.5 pb-2">
                  <CardTitle className="text-xs">{group.label}</CardTitle>
                </CardHeader>
                <CardContent className="min-w-0 px-0 pt-0 pb-2">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="pl-3.5">Player</TableHead>
                        <TableHead className="text-right">GP</TableHead>
                        <TableHead className="text-right">G</TableHead>
                        <TableHead className="text-right">A</TableHead>
                        <TableHead className="pr-3.5 text-right">P</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {group.list.map((p) => (
                        <TableRow key={p.playerId}>
                          <TableCell className="max-w-[140px] truncate pl-3.5 font-medium text-foreground">
                            {p.name?.default}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {p.gamesPlayed ?? 0}
                          </TableCell>
                          <TableCell className="text-right text-foreground">
                            {p.goals ?? 0}
                          </TableCell>
                          <TableCell className="text-right text-foreground">
                            {p.assists ?? 0}
                          </TableCell>
                          <TableCell className="pr-3.5 text-right font-semibold text-foreground">
                            {p.points ?? 0}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="min-w-0 overflow-hidden">
            <Tabs value={rosterTab} onValueChange={setRosterTab}>
              <div className="flex flex-col gap-3 px-4 pt-4 pb-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>Season roster stats</CardTitle>
                  <CardDescription className="mt-0.5">
                    Regular season skater totals — click any column to sort
                  </CardDescription>
                </div>
                <TabsList className="w-full sm:w-auto">
                  <TabsTrigger value={awayKey}>
                    {awayTeam?.commonName?.default ?? awayTeam?.abbrev}
                  </TabsTrigger>
                  <TabsTrigger value={homeKey}>
                    {homeTeam?.commonName?.default ?? homeTeam?.abbrev}
                  </TabsTrigger>
                </TabsList>
              </div>
              <Separator />
              <TabsContent value={awayKey} className="pb-2">
                <SeasonRosterTable skaters={awaySkaters} />
              </TabsContent>
              <TabsContent value={homeKey} className="pb-2">
                <SeasonRosterTable skaters={homeSkaters} />
              </TabsContent>
            </Tabs>
          </Card>
        ))}
    </div>
  );
}
