"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatGaa, formatSavePct } from "@/lib/formatters";
import { getBroadcastNetworks } from "@/lib/game-helpers";
import {
  getFinalPeriodLabel,
  isGameFinished,
  isGameLive,
  PERIOD_NAMES,
} from "@/lib/gameStatus";
import type {
  NhlLandingResponse,
  NhlLinescorePeriod,
  NhlRightRailOfficial,
  NhlRightRailResponse,
  NhlRightRailTeamStat,
  NhlTeamBoxscoreStats,
  NhlTeamSummary,
} from "@/lib/nhl";
import { getDistinctTeamBarColors, getTeamBarColor, getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";

function periodLabel(p: NhlLinescorePeriod, idx: number): string {
  const type = p.periodDescriptor?.periodType;
  if (type === "SO") return "SO";
  if (type === "OT") return "OT";
  const num = p.periodDescriptor?.number ?? idx + 1;
  return PERIOD_NAMES[num] ?? `P${num}`;
}

function officialName(o: NhlRightRailOfficial): string {
  const name = o.fullName?.default ?? o.default ?? "";
  if (!name) return "";
  return o.sweaterNumber != null ? `${name} (#${o.sweaterNumber})` : name;
}

function sumBoxStat(
  stats: NhlTeamBoxscoreStats | undefined,
  field: "pim" | "hits" | "blockedShots" | "giveaways" | "takeaways"
): number {
  if (!stats) return 0;
  const skaters = [...(stats.forwards ?? []), ...(stats.defense ?? [])];
  const sum = skaters.reduce((acc, p) => acc + (Number(p[field]) || 0), 0);
  if (field === "pim") {
    return (
      sum +
      (stats.goalies ?? []).reduce((acc, g) => acc + (Number(g.pim) || 0), 0)
    );
  }
  return sum;
}

interface StatBarDisplayRow {
  label: string;
  awayDisplay: string;
  homeDisplay: string;
  awaySub?: string;
  homeSub?: string;
  awayNum: number;
  homeNum: number;
}

function buildGameStatRows(
  teamGameStats: NhlRightRailTeamStat[] | undefined,
  awayTeam?: NhlTeamSummary | null,
  homeTeam?: NhlTeamSummary | null,
  awayStats?: NhlTeamBoxscoreStats,
  homeStats?: NhlTeamBoxscoreStats
): StatBarDisplayRow[] {
  if (teamGameStats && teamGameStats.length > 0) {
    const byCat = new Map(teamGameStats.map((s) => [s.category, s]));
    const rows: StatBarDisplayRow[] = [];

    const addCount = (cat: string, label: string) => {
      const item = byCat.get(cat);
      if (!item) return;
      const a = Number(item.awayValue ?? 0);
      const h = Number(item.homeValue ?? 0);
      rows.push({
        label,
        awayDisplay: String(item.awayValue ?? 0),
        homeDisplay: String(item.homeValue ?? 0),
        awayNum: a,
        homeNum: h,
      });
    };

    const addPct = (pctCat: string, subCat: string, label: string) => {
      const pctItem = byCat.get(pctCat);
      const subItem = byCat.get(subCat);
      if (!pctItem && !subItem) return;
      const aRaw = Number(pctItem?.awayValue ?? 0);
      const hRaw = Number(pctItem?.homeValue ?? 0);
      const aPct = aRaw <= 1 ? aRaw * 100 : aRaw;
      const hPct = hRaw <= 1 ? hRaw * 100 : hRaw;
      rows.push({
        label,
        awayDisplay: `${aPct.toFixed(aPct % 1 === 0 ? 0 : 1)}%`,
        homeDisplay: `${hPct.toFixed(hPct % 1 === 0 ? 0 : 1)}%`,
        awaySub: subItem ? String(subItem.awayValue) : undefined,
        homeSub: subItem ? String(subItem.homeValue) : undefined,
        awayNum: aPct,
        homeNum: hPct,
      });
    };

    addCount("sog", "Shots On Goal");
    addPct("faceoffWinningPctg", "faceoffWins", "Face-off %");
    addPct("powerPlayPctg", "powerPlay", "Power Play %");
    addCount("pim", "Penalty Minutes");
    addCount("hits", "Hits");
    addCount("blockedShots", "Blocked Shots");
    addCount("giveaways", "Giveaways");
    addCount("takeaways", "Takeaways");

    return rows;
  }

  // Fallback when right-rail stats aren't present
  if (!awayStats && !homeStats && awayTeam?.sog == null) return [];
  const rows: StatBarDisplayRow[] = [];
  if (awayTeam?.sog != null || homeTeam?.sog != null) {
    rows.push({
      label: "Shots On Goal",
      awayDisplay: String(awayTeam?.sog ?? 0),
      homeDisplay: String(homeTeam?.sog ?? 0),
      awayNum: awayTeam?.sog ?? 0,
      homeNum: homeTeam?.sog ?? 0,
    });
  }
  if (awayStats || homeStats) {
    const fields: [
      "pim" | "hits" | "blockedShots" | "giveaways" | "takeaways",
      string,
    ][] = [
      ["pim", "Penalty Minutes"],
      ["hits", "Hits"],
      ["blockedShots", "Blocked Shots"],
      ["giveaways", "Giveaways"],
      ["takeaways", "Takeaways"],
    ];
    for (const [f, label] of fields) {
      const a = sumBoxStat(awayStats, f);
      const h = sumBoxStat(homeStats, f);
      rows.push({
        label,
        awayDisplay: String(a),
        homeDisplay: String(h),
        awayNum: a,
        homeNum: h,
      });
    }
  }
  return rows;
}

function TeamComparisonHeader({
  awayTeam,
  homeTeam,
  awayColor,
  homeColor,
  title,
  isDark,
}: {
  awayTeam?: NhlTeamSummary | null;
  homeTeam?: NhlTeamSummary | null;
  awayColor: string;
  homeColor: string;
  title: string;
  isDark: boolean;
}) {
  const awayLogo = awayTeam?.abbrev
    ? getTeamLogoUrl(awayTeam.abbrev, isDark ? "dark" : "light")
    : awayTeam?.logo;
  const homeLogo = homeTeam?.abbrev
    ? getTeamLogoUrl(homeTeam.abbrev, isDark ? "dark" : "light")
    : homeTeam?.logo;

  return (
    <CardHeader
      className="pb-2.5"
      style={{
        backgroundImage: `linear-gradient(90deg, ${awayColor}26 0%, transparent 40%, transparent 60%, ${homeColor}26 100%)`,
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2">
          {awayLogo && (
            <Image
              unoptimized
              src={awayLogo}
              alt=""
              width={24}
              height={24}
              className="size-6 shrink-0 object-contain"
            />
          )}
          <span className="text-xs font-extrabold tracking-tight text-foreground">
            {awayTeam?.abbrev}
          </span>
        </div>

        <CardTitle className="text-sm font-bold">{title}</CardTitle>

        <div className="inline-flex items-center gap-2">
          <span className="text-xs font-extrabold tracking-tight text-foreground">
            {homeTeam?.abbrev}
          </span>
          {homeLogo && (
            <Image
              unoptimized
              src={homeLogo}
              alt=""
              width={24}
              height={24}
              className="size-6 shrink-0 object-contain"
            />
          )}
        </div>
      </div>
    </CardHeader>
  );
}

function TeamComparisonBarsList({
  rows,
  awayColor,
  homeColor,
}: {
  rows: StatBarDisplayRow[];
  awayColor: string;
  homeColor: string;
}) {
  return (
    <div className="space-y-3.5">
      {rows.map((row) => {
        const total = row.awayNum + row.homeNum;
        const awayPct =
          total > 0
            ? Math.max(8, Math.min(92, Math.round((row.awayNum / total) * 100)))
            : 0;
        const awayLeads = row.awayNum > row.homeNum;
        const homeLeads = row.homeNum > row.awayNum;

        return (
          <div key={row.label} className="space-y-1.5">
            <div className="grid grid-cols-[1fr_auto_1fr] items-baseline gap-2">
              <div className="flex items-center gap-1.5">
                {awayLeads && (
                  <span
                    aria-hidden="true"
                    className="size-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: awayColor }}
                  />
                )}
                <span
                  className={cn(
                    "text-sm tabular-nums",
                    awayLeads || row.awayNum === row.homeNum
                      ? "font-extrabold text-foreground"
                      : "font-semibold text-muted-foreground"
                  )}
                >
                  {row.awayDisplay}
                </span>
              </div>

              <span className="text-center text-[0.6875rem] font-semibold text-muted-foreground">
                {row.label}
              </span>

              <div className="flex items-center justify-end gap-1.5">
                <span
                  className={cn(
                    "text-right text-sm tabular-nums",
                    homeLeads || row.awayNum === row.homeNum
                      ? "font-extrabold text-foreground"
                      : "font-semibold text-muted-foreground"
                  )}
                >
                  {row.homeDisplay}
                </span>
                {homeLeads && (
                  <span
                    aria-hidden="true"
                    className="size-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: homeColor }}
                  />
                )}
              </div>
            </div>

            {/* Continuous Tug-of-War Bar */}
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted/70">
              {total > 0 && (
                <>
                  <div
                    className="h-full transition-all duration-300"
                    style={{
                      width: `${awayPct}%`,
                      backgroundColor: awayColor,
                    }}
                  />
                  <div className="w-0.5 shrink-0 bg-card" />
                  <div
                    className="h-full transition-all duration-300"
                    style={{
                      width: `${100 - awayPct}%`,
                      backgroundColor: homeColor,
                    }}
                  />
                </>
              )}
            </div>

            {(row.awaySub || row.homeSub) && (
              <div className="flex items-center justify-between text-[0.625rem] font-medium tabular-nums text-muted-foreground">
                <span>{row.awaySub ?? ""}</span>
                <span>{row.homeSub ?? ""}</span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function GameStatsBarCard({
  teamGameStats,
  awayTeam,
  homeTeam,
  awayStats,
  homeStats,
}: {
  teamGameStats?: NhlRightRailTeamStat[];
  awayTeam?: NhlTeamSummary | null;
  homeTeam?: NhlTeamSummary | null;
  awayStats?: NhlTeamBoxscoreStats;
  homeStats?: NhlTeamBoxscoreStats;
}) {
  const isDark = useIsDarkTheme();
  const [awayColor, homeColor] = getDistinctTeamBarColors(
    awayTeam?.abbrev,
    homeTeam?.abbrev,
    isDark
  );

  const rows = buildGameStatRows(
    teamGameStats,
    awayTeam,
    homeTeam,
    awayStats,
    homeStats
  );
  if (rows.length === 0) return null;

  return (
    <Card className="overflow-hidden">
      <TeamComparisonHeader
        awayTeam={awayTeam}
        homeTeam={homeTeam}
        awayColor={awayColor}
        homeColor={homeColor}
        title="Team Comparison"
        isDark={isDark}
      />

      <Separator />

      <CardContent className="pt-3.5">
        <TeamComparisonBarsList
          rows={rows}
          awayColor={awayColor}
          homeColor={homeColor}
        />
      </CardContent>
    </Card>
  );
}

export function MatchStatsCard({
  landing,
  rightRail,
  awayTeam,
  homeTeam,
  awayStats,
  homeStats,
  hideLinescore = false,
}: {
  landing: NhlLandingResponse | null;
  rightRail: NhlRightRailResponse | null;
  awayTeam?: NhlTeamSummary | null;
  homeTeam?: NhlTeamSummary | null;
  awayStats?: NhlTeamBoxscoreStats;
  homeStats?: NhlTeamBoxscoreStats;
  hideLinescore?: boolean;
}) {
  const isDark = useIsDarkTheme();
  const [periodView, setPeriodView] = useState<"goals" | "shots">("goals");
  const [awayColor, homeColor] = getDistinctTeamBarColors(
    awayTeam?.abbrev,
    homeTeam?.abbrev,
    isDark
  );

  const linescorePeriods =
    rightRail?.linescore?.byPeriod ?? landing?.summary?.linescore?.byPeriod ?? [];
  const awayTotalGoals =
    rightRail?.linescore?.totals?.away ??
    landing?.summary?.linescore?.totals?.away ??
    awayTeam?.score ??
    0;
  const homeTotalGoals =
    rightRail?.linescore?.totals?.home ??
    landing?.summary?.linescore?.totals?.home ??
    homeTeam?.score ??
    0;

  const shotsByPeriod = rightRail?.shotsByPeriod ?? [];
  const totalAwayShots =
    awayTeam?.sog ??
    shotsByPeriod.reduce((acc, p) => acc + (p.away ?? 0), 0);
  const totalHomeShots =
    homeTeam?.sog ??
    shotsByPeriod.reduce((acc, p) => acc + (p.home ?? 0), 0);

  const statRows = buildGameStatRows(
    rightRail?.teamGameStats,
    awayTeam,
    homeTeam,
    awayStats,
    homeStats
  );

  const showLinescore =
    !hideLinescore &&
    (linescorePeriods.length > 0 || shotsByPeriod.length > 0);
  const activePeriodView =
    periodView === "shots" && shotsByPeriod.length > 0
      ? "shots"
      : linescorePeriods.length > 0
        ? "goals"
        : "shots";
  const periods = activePeriodView === "shots" ? shotsByPeriod : linescorePeriods;
  const awayPeriodTotal =
    activePeriodView === "shots" ? totalAwayShots : awayTotalGoals;
  const homePeriodTotal =
    activePeriodView === "shots" ? totalHomeShots : homeTotalGoals;

  if (!showLinescore && statRows.length === 0) return null;

  return (
    <Card className="overflow-hidden">
      <TeamComparisonHeader
        awayTeam={awayTeam}
        homeTeam={homeTeam}
        awayColor={awayColor}
        homeColor={homeColor}
        title="Match Stats"
        isDark={isDark}
      />
      <Separator />

      {showLinescore && (
        <div className="border-b border-border/70 bg-muted/20 px-4 py-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-muted-foreground">
              {activePeriodView === "shots" ? "Shots by period" : "Goals by period"}
            </span>
            {linescorePeriods.length > 0 && shotsByPeriod.length > 0 && (
              <ToggleGroup
                type="single"
                variant="outline"
                size="sm"
                value={activePeriodView}
                onValueChange={(val) => {
                  if (val === "goals" || val === "shots") {
                    setPeriodView(val);
                  }
                }}
              >
                <ToggleGroupItem
                  value="goals"
                  className="h-6 px-2 text-[0.6875rem] font-semibold"
                >
                  Goals
                </ToggleGroupItem>
                <ToggleGroupItem
                  value="shots"
                  className="h-6 px-2 text-[0.6875rem] font-semibold"
                >
                  Shots
                </ToggleGroupItem>
              </ToggleGroup>
            )}
          </div>

          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="h-7 pl-0 text-[0.6875rem]">Team</TableHead>
                {periods.map((p, idx) => (
                  <TableHead key={idx} className="h-7 text-center text-[0.6875rem]">
                    {periodLabel(p, idx)}
                  </TableHead>
                ))}
                <TableHead className="h-7 pr-0 text-right text-[0.6875rem] font-bold text-foreground">
                  T
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[
                {
                  team: awayTeam,
                  color: awayColor,
                  total: awayPeriodTotal,
                  side: "away" as const,
                },
                {
                  team: homeTeam,
                  color: homeColor,
                  total: homePeriodTotal,
                  side: "home" as const,
                },
              ].map(({ team, color, total, side }) => (
                <TableRow key={side} className="hover:bg-transparent">
                  <TableCell className="py-1.5 pl-0">
                    <Link
                      href={team?.abbrev ? `/teams/${team.abbrev}` : "/teams"}
                      className="inline-flex items-center gap-2 font-bold text-foreground hover:text-primary"
                    >
                      <span
                        aria-hidden="true"
                        className="h-3.5 w-1 shrink-0 rounded-full"
                        style={{ backgroundColor: color }}
                      />
                      <span>{team?.abbrev}</span>
                    </Link>
                  </TableCell>
                  {periods.map((p, idx) => (
                    <TableCell
                      key={idx}
                      className="py-1.5 text-center tabular-nums text-muted-foreground"
                    >
                      {p[side] ?? "—"}
                    </TableCell>
                  ))}
                  <TableCell className="py-1.5 pr-0 text-right text-sm font-extrabold tabular-nums text-foreground">
                    {total}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {statRows.length > 0 && (
        <CardContent className="pt-4">
          <TeamComparisonBarsList
            rows={statRows}
            awayColor={awayColor}
            homeColor={homeColor}
          />
        </CardContent>
      )}
    </Card>
  );
}

export function GameRightRail({
  landing,
  rightRail,
  awayTeam,
  homeTeam,
  awayStats,
  homeStats,
  isUpcoming,
  hideLinescore = false,
}: {
  landing: NhlLandingResponse | null;
  rightRail: NhlRightRailResponse | null;
  awayTeam?: NhlTeamSummary | null;
  homeTeam?: NhlTeamSummary | null;
  awayStats?: NhlTeamBoxscoreStats;
  homeStats?: NhlTeamBoxscoreStats;
  isUpcoming: boolean;
  hideLinescore?: boolean;
}) {
  const isDark = useIsDarkTheme();
  const [awayColor, homeColor] = getDistinctTeamBarColors(
    awayTeam?.abbrev,
    homeTeam?.abbrev,
    isDark
  );

  const seriesGames =
    rightRail?.seasonSeries && rightRail.seasonSeries.length > 0
      ? rightRail.seasonSeries
      : (landing?.seasonSeries ?? []);
  const awayWins = rightRail?.seasonSeriesWins?.awayTeamWins ?? 0;
  const homeWins = rightRail?.seasonSeriesWins?.homeTeamWins ?? 0;
  const seriesSummaryLabel =
    awayWins > homeWins
      ? `${awayTeam?.abbrev} leads ${awayWins}-${homeWins}`
      : homeWins > awayWins
        ? `${homeTeam?.abbrev} leads ${homeWins}-${awayWins}`
        : awayWins > 0
          ? `Series tied ${awayWins}-${homeWins}`
          : null;

  const awayTotals = landing?.matchup?.goalieComparison?.awayTeam?.teamTotals;
  const homeTotals = landing?.matchup?.goalieComparison?.homeTeam?.teamTotals;
  const networks = getBroadcastNetworks(landing?.tvBroadcasts).join(", ");
  const locationText = [
    landing?.venue?.default,
    landing?.venueLocation?.default,
  ]
    .filter(Boolean)
    .join(", ");

  const referees = (rightRail?.gameInfo?.referees ?? [])
    .map(officialName)
    .filter(Boolean);
  const linesmen = (rightRail?.gameInfo?.linesmen ?? [])
    .map(officialName)
    .filter(Boolean);
  const awayCoach = rightRail?.gameInfo?.awayTeam?.headCoach?.default;
  const homeCoach = rightRail?.gameInfo?.homeTeam?.headCoach?.default;

  return (
    <aside className="space-y-5 lg:sticky lg:top-14">
      {/* Module 1: Unified Match Stats (Linescore + Team Comparison) */}
      {!isUpcoming && (
        <MatchStatsCard
          landing={landing}
          rightRail={rightRail}
          awayTeam={awayTeam}
          homeTeam={homeTeam}
          awayStats={awayStats}
          homeStats={homeStats}
          hideLinescore={hideLinescore}
        />
      )}

      {/* Upcoming Team Averages */}
      {isUpcoming && (awayTotals || homeTotals) && (
        <Card className="overflow-hidden">
          <TeamComparisonHeader
            awayTeam={awayTeam}
            homeTeam={homeTeam}
            awayColor={awayColor}
            homeColor={homeColor}
            title="Team Averages"
            isDark={isDark}
          />
          <Separator />
          <CardContent className="space-y-2.5 pt-3.5 text-xs">
            <div className="flex items-center justify-between border-b border-border/70 pb-2 font-semibold tabular-nums">
              <span>{formatGaa(awayTotals?.gaa)}</span>
              <span className="font-medium text-muted-foreground">GA / GP</span>
              <span>{formatGaa(homeTotals?.gaa)}</span>
            </div>
            <div className="flex items-center justify-between border-b border-border/70 pb-2 font-semibold tabular-nums">
              <span>
                {formatGaa(landing?.summary?.teamStats?.away?.goalsForPerGame)}
              </span>
              <span className="font-medium text-muted-foreground">GF / GP</span>
              <span>
                {formatGaa(landing?.summary?.teamStats?.home?.goalsForPerGame)}
              </span>
            </div>
            <div className="flex items-center justify-between font-semibold tabular-nums">
              <span>{formatSavePct(awayTotals?.savePctg)}</span>
              <span className="font-medium text-muted-foreground">
                Team SV%
              </span>
              <span>{formatSavePct(homeTotals?.savePctg)}</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Module 2: Unified Series & Arena Info */}
      <Card className="overflow-hidden">
        {seriesGames.length > 0 && (
          <>
            <CardHeader className="flex-row items-center justify-between gap-2 pb-2.5">
              <CardTitle className="text-sm font-bold">Season Series</CardTitle>
              {seriesSummaryLabel && (
                <span className="text-xs font-semibold text-muted-foreground">
                  {seriesSummaryLabel}
                </span>
              )}
            </CardHeader>
            <Separator />
            <CardContent className="divide-y divide-border/50 p-0 text-xs">
              {seriesGames.map((g, idx) => {
                const finished = isGameFinished(g);
                const live = isGameLive(g);
                const hasScore =
                  g.awayTeam?.score != null && g.homeTeam?.score != null;
                const aColor = getTeamBarColor(g.awayTeam?.abbrev, isDark);
                const hColor = getTeamBarColor(g.homeTeam?.abbrev, isDark);

                const row = (
                  <div className="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-accent/40">
                    <div className="flex min-w-0 items-center gap-3 tabular-nums">
                      <span className="w-11 shrink-0 text-[0.6875rem] font-medium text-muted-foreground">
                        {g.gameDate?.slice(5)}
                      </span>
                      <div className="flex items-center gap-1.5 font-bold text-foreground">
                        <span
                          aria-hidden="true"
                          className="h-3 w-1 rounded-full"
                          style={{ backgroundColor: aColor }}
                        />
                        <span>{g.awayTeam?.abbrev}</span>
                        {hasScore && (
                          <span className="ml-0.5">{g.awayTeam?.score}</span>
                        )}
                      </div>
                      <span className="text-muted-foreground">@</span>
                      <div className="flex items-center gap-1.5 font-bold text-foreground">
                        <span
                          aria-hidden="true"
                          className="h-3 w-1 rounded-full"
                          style={{ backgroundColor: hColor }}
                        />
                        <span>{g.homeTeam?.abbrev}</span>
                        {hasScore && (
                          <span className="ml-0.5">{g.homeTeam?.score}</span>
                        )}
                      </div>
                    </div>

                    {live ? (
                      <Badge
                        variant="success-solid"
                        className="px-1.5 py-0 text-[0.625rem]"
                      >
                        LIVE
                      </Badge>
                    ) : finished ? (
                      <span className="text-[0.6875rem] font-semibold text-muted-foreground">
                        {getFinalPeriodLabel(g)}
                      </span>
                    ) : (
                      <span className="text-[0.6875rem] text-muted-foreground">
                        Scheduled
                      </span>
                    )}
                  </div>
                );

                return g.id ? (
                  <Link key={g.id} href={`/game/${g.id}`} className="block">
                    {row}
                  </Link>
                ) : (
                  <div key={g.gameDate ?? idx}>{row}</div>
                );
              })}
            </CardContent>
            <Separator />
          </>
        )}

        <CardHeader className="pb-2.5 pt-3.5">
          <CardTitle className="text-sm font-bold">Arena &amp; Officials</CardTitle>
        </CardHeader>
        <Separator />
        <CardContent className="pt-3.5">
          <dl className="grid grid-cols-[84px_1fr] gap-x-2 gap-y-2.5 text-xs">
            <dt className="font-medium text-muted-foreground">Venue</dt>
            <dd className="font-medium text-foreground">
              {locationText || "TBD"}
            </dd>

            <dt className="font-medium text-muted-foreground">Networks</dt>
            <dd className="font-medium text-foreground">
              {networks || "TBD"}
            </dd>

            {(awayCoach || homeCoach) && (
              <>
                <dt className="font-medium text-muted-foreground">Coaches</dt>
                <dd className="space-y-0.5 font-medium text-foreground">
                  {awayCoach && (
                    <div>
                      <span className="text-muted-foreground">
                        {awayTeam?.abbrev}:
                      </span>{" "}
                      {awayCoach}
                    </div>
                  )}
                  {homeCoach && (
                    <div>
                      <span className="text-muted-foreground">
                        {homeTeam?.abbrev}:
                      </span>{" "}
                      {homeCoach}
                    </div>
                  )}
                </dd>
              </>
            )}

            {referees.length > 0 && (
              <>
                <dt className="font-medium text-muted-foreground">Referees</dt>
                <dd className="font-medium text-foreground">
                  {referees.join(", ")}
                </dd>
              </>
            )}

            {linesmen.length > 0 && (
              <>
                <dt className="font-medium text-muted-foreground">Linesmen</dt>
                <dd className="font-medium text-foreground">
                  {linesmen.join(", ")}
                </dd>
              </>
            )}
          </dl>
        </CardContent>
      </Card>
    </aside>
  );
}
