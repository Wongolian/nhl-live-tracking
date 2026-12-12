"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ShieldCheck, Trophy } from "lucide-react";
import useSWR from "swr";
import type { EspnMatchupPayload } from "@/app/api/espn/matchup/route";
import { InjuryReportCard } from "@/components/teams/injury-report-card";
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
import { TeamLogoBadge } from "@/components/ui/team-logo-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { jsonFetcher } from "@/lib/fetcher";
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
import { getTeamBarColor } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";
import { useWatchlist } from "@/lib/watchlist";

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
            <TableCell className="sticky left-0 z-10 max-w-37.5 truncate bg-card/95 pr-2 font-medium text-foreground backdrop-blur-xs">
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
  const teamBarColor = getTeamBarColor(team?.abbrev, isDark);

  return (
    <div className="space-y-3">
      <div className="space-y-2 text-xs sm:grid sm:grid-cols-[1fr_repeat(4,minmax(56px,auto))] sm:items-center sm:gap-2 sm:space-y-0">
        <div className="flex min-w-0 items-center gap-2.5">
          <TeamLogoBadge
            abbrev={team?.abbrev}
            logoUrl={team?.logo}
            size="sm"
            alt={team?.abbrev ?? ""}
          />
          <span className="truncate text-sm font-bold text-foreground">
            {team?.commonName?.default ?? team?.abbrev}
          </span>
        </div>

        <div className="grid grid-cols-4 gap-1 rounded-xl bg-muted/60 px-2 py-1.5 text-center sm:contents sm:bg-transparent sm:p-0">
          <div className="text-center">
            <div className="font-bold tabular-nums text-foreground">
              {totals?.record ?? "—"}
            </div>
            <div className="text-[0.625rem] text-muted-foreground">W-L-OT</div>
          </div>
          <div className="text-center">
            <div className="font-bold tabular-nums text-foreground">
              {formatGaa(totals?.gaa)}
            </div>
            <div className="text-[0.625rem] text-muted-foreground">GAA</div>
          </div>
          <div className="text-center">
            <div className="font-bold tabular-nums text-foreground">
              {formatSavePct(totals?.savePctg)}
            </div>
            <div className="text-[0.625rem] text-muted-foreground">SV%</div>
          </div>
          <div className="text-center">
            <div className="font-bold tabular-nums text-foreground">
              {totals?.shutouts ?? 0}
            </div>
            <div className="text-[0.625rem] text-muted-foreground">SO</div>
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
              <Avatar
                className="size-10 shrink-0 border"
                style={{
                  borderColor: `${teamBarColor}55`,
                  backgroundColor: `${teamBarColor}18`,
                }}
              >
                <AvatarImage
                  src={g.headshot}
                  alt={g.name?.default ?? ""}
                  className="object-cover"
                />
                <AvatarFallback className="text-xs font-bold">
                  {team?.abbrev}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <div className="truncate font-medium text-foreground">
                  {g.name?.default}
                </div>
                <div className="text-[0.6875rem] tabular-nums text-muted-foreground">
                  #{g.sweaterNumber ?? "—"}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1 rounded-xl bg-muted/40 px-2 py-1.5 text-center sm:contents sm:bg-transparent sm:p-0">
              <div className="text-center">
                <div className="font-medium tabular-nums text-foreground">
                  {g.record ?? "—"}
                </div>
                <div className="text-[0.625rem] text-muted-foreground sm:hidden">
                  W-L-OT
                </div>
              </div>
              <div className="text-center">
                <div className="font-medium tabular-nums text-foreground">
                  {formatGaa(g.gaa)}
                </div>
                <div className="text-[0.625rem] text-muted-foreground sm:hidden">
                  GAA
                </div>
              </div>
              <div className="text-center">
                <div className="font-medium tabular-nums text-foreground">
                  {formatSavePct(g.savePctg)}
                </div>
                <div className="text-[0.625rem] text-muted-foreground sm:hidden">
                  SV%
                </div>
              </div>
              <div className="text-center">
                <div className="font-medium tabular-nums text-foreground">
                  {g.shutouts ?? 0}
                </div>
                <div className="text-[0.625rem] text-muted-foreground sm:hidden">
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
  const watchlist = useWatchlist();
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

  const espnKey =
    awayTeam?.abbrev && homeTeam?.abbrev
      ? `/api/espn/matchup?away=${encodeURIComponent(
          awayTeam.abbrev
        )}&home=${encodeURIComponent(homeTeam.abbrev)}${
          landing.gameDate
            ? `&date=${encodeURIComponent(landing.gameDate)}`
            : ""
        }`
      : null;

  const { data: espnData } = useSWR<EspnMatchupPayload>(espnKey, jsonFetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 60000,
  });

  const probables = espnData?.probables ?? null;
  const hasProbables = Boolean(probables?.awayGoalie || probables?.homeGoalie);
  const awayInjuries = espnData?.awayInjuries ?? [];
  const homeInjuries = espnData?.homeInjuries ?? [];
  const hasAnyInjuries = awayInjuries.length > 0 || homeInjuries.length > 0;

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

  const fantasyMatchupPlayers = useMemo(() => {
    if (watchlist.length === 0) return [];
    const awayAb = awayTeam?.abbrev?.toUpperCase();
    const homeAb = homeTeam?.abbrev?.toUpperCase();
    if (!awayAb && !homeAb) return [];

    const skaterById = new Map<string, NhlSeasonSkaterStat>();
    for (const s of seasonSkaters) {
      skaterById.set(String(s.playerId), s);
    }

    const goalieById = new Map<
      string,
      { record?: string; gaa?: number; savePctg?: number }
    >();
    for (const g of goalieComp?.awayTeam?.leaders ?? []) {
      goalieById.set(String(g.playerId), g);
    }
    for (const g of goalieComp?.homeTeam?.leaders ?? []) {
      goalieById.set(String(g.playerId), g);
    }

    return watchlist
      .filter((p) => {
        const ab = p.teamAbbrev?.toUpperCase();
        return ab === awayAb || ab === homeAb;
      })
      .map((p) => ({
        player: p,
        skater: skaterById.get(p.id) ?? null,
        goalie: goalieById.get(p.id) ?? null,
      }));
  }, [watchlist, awayTeam?.abbrev, homeTeam?.abbrev, seasonSkaters, goalieComp]);

  return (
    <div className="space-y-4">
      {/* Your Fantasy / Watched Players in This Matchup */}
      {fantasyMatchupPlayers.length > 0 && (
        <Card className="overflow-hidden">
          <CardHeader className="pb-2.5">
            <CardTitle className="flex items-center gap-2 text-sm font-bold">
              <Trophy className="size-4 text-amber-500" />
              Your Fantasy Players in This Matchup
            </CardTitle>
            <CardDescription className="text-xs">
              Rostered & watched players suited up for {awayTeam?.abbrev} @{" "}
              {homeTeam?.abbrev}.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {fantasyMatchupPlayers.map(({ player, skater, goalie }) => {
              const color = getTeamBarColor(player.teamAbbrev, isDark);
              const isBench =
                player.slotGroup === "bench" || player.slotGroup === "ir";
              return (
                <div
                  key={player.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-muted/25 px-3 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar
                      className="size-10 shrink-0 border-2"
                      style={{ borderColor: color }}
                    >
                      <AvatarImage
                        src={player.headshot}
                        alt={player.name}
                        className="object-cover"
                      />
                      <AvatarFallback className="text-xs font-bold">
                        {player.teamAbbrev}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-foreground">
                        {player.name}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        <TeamLogoBadge abbrev={player.teamAbbrev} size="xs" />
                        <span className="font-semibold text-foreground/80">
                          {player.position}
                        </span>
                        {isBench && (
                          <Badge
                            variant="outline"
                            className="px-1 py-0 text-[0.625rem] font-bold uppercase text-amber-500 border-amber-500/40"
                          >
                            {player.lineupSlot ?? "BE"}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right text-xs tabular-nums">
                    {skater ? (
                      <div className="font-bold text-foreground">
                        {skater.goals ?? 0}G • {skater.assists ?? 0}A •{" "}
                        {skater.points ?? 0}P
                        <div className="text-[0.6875rem] font-normal text-muted-foreground">
                          {skater.gamesPlayed ?? 0} GP
                        </div>
                      </div>
                    ) : goalie ? (
                      <div className="font-bold text-foreground">
                        {goalie.record ?? "—"} • {formatSavePct(goalie.savePctg)}
                        <div className="text-[0.6875rem] font-normal text-muted-foreground">
                          {formatGaa(goalie.gaa)} GAA
                        </div>
                      </div>
                    ) : (
                      <span className="text-muted-foreground">Active</span>
                    )}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Probable / Confirmed Starting Goalies (via ESPN) */}
      {hasProbables && probables && (
        <Card className="overflow-hidden">
          <CardHeader className="flex-row items-center justify-between gap-2 pb-2.5">
            <div>
              <CardTitle className="flex items-center gap-2 text-sm font-bold">
                <ShieldCheck className="size-4 text-primary" />
                Projected Starting Goalies
              </CardTitle>
              <CardDescription className="mt-0.5">
                Pre-game starter status via ESPN
              </CardDescription>
            </div>
          </CardHeader>
          <Separator />
          <CardContent className="grid grid-cols-1 gap-3 pt-3.5 sm:grid-cols-2">
            {[
              {
                abbrev: awayTeam?.abbrev ?? probables.awayAbbrev,
                teamName: awayTeam?.commonName?.default ?? probables.awayAbbrev,
                goalie: probables.awayGoalie,
              },
              {
                abbrev: homeTeam?.abbrev ?? probables.homeAbbrev,
                teamName: homeTeam?.commonName?.default ?? probables.homeAbbrev,
                goalie: probables.homeGoalie,
              },
            ].map((side) => (
              <div
                key={side.abbrev}
                className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-muted/25 p-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar
                    className="size-14 shrink-0 border-2"
                    style={{
                      borderColor: `${getTeamBarColor(side.abbrev, isDark)}66`,
                      backgroundColor: `${getTeamBarColor(side.abbrev, isDark)}18`,
                    }}
                  >
                    <AvatarImage
                      src={side.goalie?.headshot ?? undefined}
                      alt={side.goalie?.name ?? side.teamName}
                      className="object-cover"
                    />
                    <AvatarFallback className="text-xs font-bold">
                      {side.abbrev}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <div className="text-[0.6875rem] font-semibold text-muted-foreground">
                      {side.teamName}
                    </div>
                    <div className="truncate text-sm font-bold text-foreground">
                      {side.goalie?.name ?? "Starter TBD"}
                      {side.goalie?.jersey ? ` #${side.goalie.jersey}` : ""}
                    </div>
                  </div>
                </div>
                {side.goalie && (
                  <Badge
                    variant={side.goalie.isConfirmed ? "success" : "secondary"}
                    className="shrink-0 text-[0.625rem]"
                  >
                    {side.goalie.status}
                  </Badge>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Side-by-Side Team Injury Reports (via ESPN) */}
      {hasAnyInjuries && awayTeam?.abbrev && homeTeam?.abbrev && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <InjuryReportCard
            title={`${awayTeam.commonName?.default ?? awayTeam.abbrev} Injuries`}
            injuries={awayInjuries}
            teamAbbrev={awayTeam.abbrev}
            compact
          />
          <InjuryReportCard
            title={`${homeTeam.commonName?.default ?? homeTeam.abbrev} Injuries`}
            injuries={homeInjuries}
            teamAbbrev={homeTeam.abbrev}
            compact
          />
        </div>
      )}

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
                    <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                      <Avatar
                        className="size-11 shrink-0 border sm:size-12"
                        style={{
                          borderColor: `${awayColor}66`,
                          backgroundColor: `${awayColor}18`,
                        }}
                      >
                        <AvatarImage
                          src={awayL?.headshot}
                          alt={awayL?.name?.default ?? ""}
                          className="object-cover"
                        />
                        <AvatarFallback className="text-xs font-bold">
                          {awayTeam?.abbrev}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        {awayL?.firstName?.default && (
                          <div className="truncate text-[0.6875rem] leading-tight text-muted-foreground">
                            {awayL.firstName.default}
                          </div>
                        )}
                        <div className="truncate text-xs font-semibold leading-tight text-foreground sm:text-sm">
                          {awayL?.lastName?.default ?? awayL?.name?.default}
                        </div>
                        <div className="truncate text-[0.625rem] text-muted-foreground sm:text-[0.6875rem]">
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
                          <div className="truncate text-[0.6875rem] leading-tight text-muted-foreground">
                            {homeL.firstName.default}
                          </div>
                        )}
                        <div className="truncate text-xs font-semibold leading-tight text-foreground sm:text-sm">
                          {homeL?.lastName?.default ?? homeL?.name?.default}
                        </div>
                        <div className="truncate text-[0.625rem] text-muted-foreground sm:text-[0.6875rem]">
                          #{homeL?.sweaterNumber ?? "—"} •{" "}
                          {homeL?.positionCode ?? homeTeam?.abbrev}
                        </div>
                      </div>
                      <Avatar
                        className="size-11 shrink-0 border sm:size-12"
                        style={{
                          borderColor: `${homeColor}66`,
                          backgroundColor: `${homeColor}18`,
                        }}
                      >
                        <AvatarImage
                          src={homeL?.headshot}
                          alt={homeL?.name?.default ?? ""}
                          className="object-cover"
                        />
                        <AvatarFallback className="text-xs font-bold">
                          {homeTeam?.abbrev}
                        </AvatarFallback>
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
                          <TableCell className="max-w-35 truncate pl-3.5 font-medium text-foreground">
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
