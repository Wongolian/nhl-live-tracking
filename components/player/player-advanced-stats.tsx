"use client";

import { useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import useSWR from "swr";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { StatHeaderTooltip } from "@/components/ui/stat-tooltip";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { playerAdvancedKey } from "@/lib/cacheKeys";
import { jsonFetcher } from "@/lib/fetcher";
import {
  formatGaa,
  formatPct,
  formatPlusMinus,
  formatSavePct,
  formatSeasonLabel,
  formatSecondsToToi,
} from "@/lib/formatters";
import type {
  GoalieMergedSeasonStats,
  PlayerAdvancedStatsPayload,
  SkaterMergedSeasonStats,
} from "@/lib/nhl";
import { NHL_REGULAR_SEASON_GAMES } from "@/lib/schedule-strength";
import { cn } from "@/lib/utils";

function fmtDec(val: number | null | undefined, digits = 1): string {
  if (val == null || Number.isNaN(val)) return "—";
  return val.toFixed(digits);
}

function fmtRelPct(val: number | null | undefined): string {
  if (val == null || Number.isNaN(val)) return "—";
  const pct = val * 100;
  return pct > 0 ? `+${pct.toFixed(1)}` : pct.toFixed(1);
}

function fmtPdo(val: number | null | undefined): string {
  if (val == null || Number.isNaN(val)) return "—";
  const scaled = val < 5 ? val * 100 : val;
  return scaled.toFixed(1);
}

function fmtTotalToi(seconds: number): string {
  if (!seconds || seconds <= 0) return "—";
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function sumNullable(
  rows: SkaterMergedSeasonStats[],
  pick: (r: SkaterMergedSeasonStats) => number | null
): number | null {
  let hasAny = false;
  let total = 0;
  for (const r of rows) {
    const v = pick(r);
    if (v != null) {
      hasAny = true;
      total += v;
    }
  }
  return hasAny ? total : null;
}

function avg84(total: number | null, gp: number): string {
  if (total == null || gp <= 0) return "—";
  return String(Math.round((total / gp) * NHL_REGULAR_SEASON_GAMES));
}

function perGameCell(val: number, gp: number, perGame: boolean): string {
  if (!perGame) return String(val);
  if (gp <= 0) return "0.00";
  return (val / gp).toFixed(2);
}

function SkaterDeepDiveTables({
  seasons,
  gameType,
  section,
}: {
  seasons: SkaterMergedSeasonStats[];
  gameType: 2 | 3;
  section: "standard" | "analytics";
}) {
  const [perGame, setPerGame] = useState(false);

  const totals = useMemo(() => {
    const gp = seasons.reduce((a, s) => a + s.gamesPlayed, 0);
    const goals = seasons.reduce((a, s) => a + s.goals, 0);
    const assists = seasons.reduce((a, s) => a + s.assists, 0);
    const points = seasons.reduce((a, s) => a + s.points, 0);
    const plusMinus = seasons.reduce((a, s) => a + s.plusMinus, 0);
    const pim = seasons.reduce((a, s) => a + s.pim, 0);
    const evGoals = seasons.reduce((a, s) => a + s.evGoals, 0);
    const ppGoals = seasons.reduce((a, s) => a + s.ppGoals, 0);
    const shGoals = seasons.reduce((a, s) => a + s.shGoals, 0);
    const gwg = seasons.reduce((a, s) => a + s.gwg, 0);
    const evPoints = seasons.reduce((a, s) => a + s.evPoints, 0);
    const ppPoints = seasons.reduce((a, s) => a + s.ppPoints, 0);
    const shPoints = seasons.reduce((a, s) => a + s.shPoints, 0);
    const shots = seasons.reduce((a, s) => a + s.shots, 0);
    const timeOnIce = seasons.reduce((a, s) => a + s.timeOnIce, 0);

    const blockedAttempts = sumNullable(seasons, (s) => s.blockedAttempts);
    const missedShots = sumNullable(seasons, (s) => s.missedShots);
    const totalShotAttempts = sumNullable(seasons, (s) => s.totalShotAttempts);
    const hits = sumNullable(seasons, (s) => s.hits);
    const blockedShots = sumNullable(seasons, (s) => s.blockedShots);
    const takeaways = sumNullable(seasons, (s) => s.takeaways);
    const giveaways = sumNullable(seasons, (s) => s.giveaways);
    const emptyNetGoals = sumNullable(seasons, (s) => s.emptyNetGoals);
    const emptyNetPoints = sumNullable(seasons, (s) => s.emptyNetPoints);
    const fow = sumNullable(seasons, (s) => s.faceoffWins);
    const fol = sumNullable(seasons, (s) => s.faceoffLosses);
    const foPct =
      fow != null && fol != null && fow + fol > 0 ? fow / (fow + fol) : null;

    const satFor = sumNullable(seasons, (s) => s.satFor);
    const satAgainst = sumNullable(seasons, (s) => s.satAgainst);
    const satPct =
      satFor != null && satAgainst != null && satFor + satAgainst > 0
        ? satFor / (satFor + satAgainst)
        : null;
    const usatFor = sumNullable(seasons, (s) => s.usatFor);
    const usatAgainst = sumNullable(seasons, (s) => s.usatAgainst);
    const usatPct =
      usatFor != null && usatAgainst != null && usatFor + usatAgainst > 0
        ? usatFor / (usatFor + usatAgainst)
        : null;

    const evGf = sumNullable(seasons, (s) => s.evGoalsFor);
    const evGa = sumNullable(seasons, (s) => s.evGoalsAgainst);
    const ppGf = sumNullable(seasons, (s) => s.ppGoalsFor);
    const ppGa = sumNullable(seasons, (s) => s.ppGoalsAgainst);
    const shGf = sumNullable(seasons, (s) => s.shGoalsFor);
    const shGa = sumNullable(seasons, (s) => s.shGoalsAgainst);
    const soShots = sumNullable(seasons, (s) => s.shootoutShots);
    const soGoals = sumNullable(seasons, (s) => s.shootoutGoals);
    const soGdg = sumNullable(seasons, (s) => s.shootoutGdg);

    return {
      gp,
      goals,
      assists,
      points,
      plusMinus,
      pim,
      evGoals,
      ppGoals,
      shGoals,
      gwg,
      evPoints,
      ppPoints,
      shPoints,
      shots,
      shootingPct: shots > 0 ? goals / shots : null,
      timeOnIce,
      atoi: gp > 0 ? timeOnIce / gp : 0,
      blockedAttempts,
      missedShots,
      totalShotAttempts,
      shotsThroughPct:
        totalShotAttempts && totalShotAttempts > 0
          ? shots / totalShotAttempts
          : null,
      hits,
      blockedShots,
      takeaways,
      giveaways,
      emptyNetGoals,
      emptyNetPoints,
      fow,
      fol,
      foPct,
      satFor,
      satAgainst,
      satPct,
      usatFor,
      usatAgainst,
      usatPct,
      evGf,
      evGa,
      evGfPct:
        evGf != null && evGa != null && evGf + evGa > 0
          ? evGf / (evGf + evGa)
          : null,
      ppGf,
      ppGa,
      shGf,
      shGa,
      soShots,
      soGoals,
      soPct:
        soShots != null && soGoals != null && soShots > 0
          ? soGoals / soShots
          : null,
      soGdg,
    };
  }, [seasons]);

  if (seasons.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          No NHL {gameType === 3 ? "playoff" : "regular season"} stats available
          for this player.
        </CardContent>
      </Card>
    );
  }

  if (section === "standard") {
    return (
      <div className="space-y-5">
        {/* 1. Standard Stats */}
        <Card className="overflow-hidden">
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 px-4 pt-4 pb-3">
            <div>
              <CardTitle>Standard stats</CardTitle>
              <CardDescription className="mt-0.5">
                Scoring, strength splits, shooting, ice time, and faceoffs
              </CardDescription>
            </div>
            <Button
              type="button"
              size="xs"
              variant={perGame ? "default" : "outline"}
              onClick={() => setPerGame((prev) => !prev)}
            >
              {perGame ? "Per-game active" : "Toggle per-game"}
            </Button>
          </CardHeader>

          <Separator />

          <CardContent className="px-0 pt-0 pb-1">
            <Table>
              <TableHeader>
                <TableRow className="border-b-0 bg-muted/35 text-[0.625rem] uppercase tracking-wider hover:bg-muted/35">
                  <TableHead colSpan={2} className="h-6 pl-4" />
                  <TableHead colSpan={6} className="h-6 border-l border-border text-center">
                    Scoring
                  </TableHead>
                  <TableHead colSpan={4} className="h-6 border-l border-border text-center">
                    Goals
                  </TableHead>
                  <TableHead colSpan={3} className="h-6 border-l border-border text-center">
                    Points
                  </TableHead>
                  <TableHead colSpan={2} className="h-6 border-l border-border text-center">
                    Shots
                  </TableHead>
                  <TableHead colSpan={2} className="h-6 border-l border-border text-center">
                    Ice Time
                  </TableHead>
                  <TableHead className="h-6 border-l border-border pr-4 text-center">
                    FO
                  </TableHead>
                </TableRow>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="sticky left-0 z-10 bg-card/95 pl-4 backdrop-blur-xs">
                    Season
                  </TableHead>
                  <TableHead>Team</TableHead>
                  <TableHead className="border-l border-border text-right">GP</TableHead>
                  <TableHead className="text-right">G</TableHead>
                  <TableHead className="text-right">A</TableHead>
                  <TableHead className="text-right font-bold text-foreground">PTS</TableHead>
                  <TableHead className="text-right">+/-</TableHead>
                  <TableHead className="text-right">PIM</TableHead>
                  <TableHead className="border-l border-border text-right">EVG</TableHead>
                  <TableHead className="text-right">PPG</TableHead>
                  <TableHead className="text-right">SHG</TableHead>
                  <TableHead className="text-right">GWG</TableHead>
                  <TableHead className="border-l border-border text-right">EVP</TableHead>
                  <TableHead className="text-right">PPP</TableHead>
                  <TableHead className="text-right">SHP</TableHead>
                  <TableHead className="border-l border-border text-right">SOG</TableHead>
                  <TableHead className="text-right">S%</TableHead>
                  <TableHead className="border-l border-border text-right">TOI</TableHead>
                  <TableHead className="text-right">ATOI</TableHead>
                  <TableHead className="border-l border-border pr-4 text-right">FO%</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {seasons.map((s) => (
                  <TableRow key={s.seasonId}>
                    <TableCell className="sticky left-0 z-10 bg-card/95 pl-4 font-semibold text-foreground backdrop-blur-xs">
                      {formatSeasonLabel(s.seasonId)}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {s.teamAbbrevs}
                    </TableCell>
                    <TableCell className="border-l border-border/50 text-right text-muted-foreground">
                      {s.gamesPlayed}
                    </TableCell>
                    <TableCell className="text-right text-foreground">
                      {perGameCell(s.goals, s.gamesPlayed, perGame)}
                    </TableCell>
                    <TableCell className="text-right text-foreground">
                      {perGameCell(s.assists, s.gamesPlayed, perGame)}
                    </TableCell>
                    <TableCell className="text-right font-bold text-foreground">
                      {perGameCell(s.points, s.gamesPlayed, perGame)}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "text-right",
                        s.plusMinus > 0
                          ? "text-success"
                          : s.plusMinus < 0
                            ? "text-destructive"
                            : "text-muted-foreground"
                      )}
                    >
                      {formatPlusMinus(s.plusMinus)}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {perGameCell(s.pim, s.gamesPlayed, perGame)}
                    </TableCell>
                    <TableCell className="border-l border-border/50 text-right text-muted-foreground">
                      {perGameCell(s.evGoals, s.gamesPlayed, perGame)}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {perGameCell(s.ppGoals, s.gamesPlayed, perGame)}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {perGameCell(s.shGoals, s.gamesPlayed, perGame)}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {perGameCell(s.gwg, s.gamesPlayed, perGame)}
                    </TableCell>
                    <TableCell className="border-l border-border/50 text-right text-muted-foreground">
                      {perGameCell(s.evPoints, s.gamesPlayed, perGame)}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {perGameCell(s.ppPoints, s.gamesPlayed, perGame)}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {perGameCell(s.shPoints, s.gamesPlayed, perGame)}
                    </TableCell>
                    <TableCell className="border-l border-border/50 text-right text-muted-foreground">
                      {perGameCell(s.shots, s.gamesPlayed, perGame)}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {formatPct(s.shootingPct)}
                    </TableCell>
                    <TableCell className="border-l border-border/50 text-right text-muted-foreground">
                      {fmtTotalToi(s.timeOnIce)}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {formatSecondsToToi(s.timeOnIcePerGame)}
                    </TableCell>
                    <TableCell className="border-l border-border/50 pr-4 text-right text-muted-foreground">
                      {formatPct(s.faceoffWinPct)}
                    </TableCell>
                  </TableRow>
                ))}

                {/* Career Totals */}
                <TableRow className="bg-muted/50 font-bold hover:bg-muted/50">
                  <TableCell className="sticky left-0 z-10 bg-muted/95 pl-4 text-foreground">
                    Career ({seasons.length} yr{seasons.length === 1 ? "" : "s"})
                  </TableCell>
                  <TableCell className="text-muted-foreground">NHL</TableCell>
                  <TableCell className="border-l border-border/50 text-right">
                    {totals.gp}
                  </TableCell>
                  <TableCell className="text-right">
                    {perGameCell(totals.goals, totals.gp, perGame)}
                  </TableCell>
                  <TableCell className="text-right">
                    {perGameCell(totals.assists, totals.gp, perGame)}
                  </TableCell>
                  <TableCell className="text-right">
                    {perGameCell(totals.points, totals.gp, perGame)}
                  </TableCell>
                  <TableCell className="text-right">
                    {formatPlusMinus(totals.plusMinus)}
                  </TableCell>
                  <TableCell className="text-right">
                    {perGameCell(totals.pim, totals.gp, perGame)}
                  </TableCell>
                  <TableCell className="border-l border-border/50 text-right">
                    {perGameCell(totals.evGoals, totals.gp, perGame)}
                  </TableCell>
                  <TableCell className="text-right">
                    {perGameCell(totals.ppGoals, totals.gp, perGame)}
                  </TableCell>
                  <TableCell className="text-right">
                    {perGameCell(totals.shGoals, totals.gp, perGame)}
                  </TableCell>
                  <TableCell className="text-right">
                    {perGameCell(totals.gwg, totals.gp, perGame)}
                  </TableCell>
                  <TableCell className="border-l border-border/50 text-right">
                    {perGameCell(totals.evPoints, totals.gp, perGame)}
                  </TableCell>
                  <TableCell className="text-right">
                    {perGameCell(totals.ppPoints, totals.gp, perGame)}
                  </TableCell>
                  <TableCell className="text-right">
                    {perGameCell(totals.shPoints, totals.gp, perGame)}
                  </TableCell>
                  <TableCell className="border-l border-border/50 text-right">
                    {perGameCell(totals.shots, totals.gp, perGame)}
                  </TableCell>
                  <TableCell className="text-right">
                    {formatPct(totals.shootingPct)}
                  </TableCell>
                  <TableCell className="border-l border-border/50 text-right">
                    {fmtTotalToi(totals.timeOnIce)}
                  </TableCell>
                  <TableCell className="text-right">
                    {formatSecondsToToi(totals.atoi)}
                  </TableCell>
                  <TableCell className="border-l border-border/50 pr-4 text-right">
                    {formatPct(totals.foPct)}
                  </TableCell>
                </TableRow>

                {/* 84-Game Average */}
                {gameType === 2 && !perGame && totals.gp > 0 && (
                  <TableRow className="bg-muted/25 font-medium text-muted-foreground hover:bg-muted/25">
                    <TableCell className="sticky left-0 z-10 bg-card/95 pl-4 font-semibold text-muted-foreground">
                      84-Game Avg
                    </TableCell>
                    <TableCell>NHL</TableCell>
                    <TableCell className="border-l border-border/50 text-right">
                      {NHL_REGULAR_SEASON_GAMES}
                    </TableCell>
                    <TableCell className="text-right">
                      {avg84(totals.goals, totals.gp)}
                    </TableCell>
                    <TableCell className="text-right">
                      {avg84(totals.assists, totals.gp)}
                    </TableCell>
                    <TableCell className="text-right font-semibold text-foreground">
                      {avg84(totals.points, totals.gp)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatPlusMinus(
                        Math.round(
                          (totals.plusMinus / totals.gp) *
                            NHL_REGULAR_SEASON_GAMES
                        )
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {avg84(totals.pim, totals.gp)}
                    </TableCell>
                    <TableCell className="border-l border-border/50 text-right">
                      {avg84(totals.evGoals, totals.gp)}
                    </TableCell>
                    <TableCell className="text-right">
                      {avg84(totals.ppGoals, totals.gp)}
                    </TableCell>
                    <TableCell className="text-right">
                      {avg84(totals.shGoals, totals.gp)}
                    </TableCell>
                    <TableCell className="text-right">
                      {avg84(totals.gwg, totals.gp)}
                    </TableCell>
                    <TableCell className="border-l border-border/50 text-right">
                      {avg84(totals.evPoints, totals.gp)}
                    </TableCell>
                    <TableCell className="text-right">
                      {avg84(totals.ppPoints, totals.gp)}
                    </TableCell>
                    <TableCell className="text-right">
                      {avg84(totals.shPoints, totals.gp)}
                    </TableCell>
                    <TableCell className="border-l border-border/50 text-right">
                      {avg84(totals.shots, totals.gp)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatPct(totals.shootingPct)}
                    </TableCell>
                    <TableCell className="border-l border-border/50 text-right">
                      {fmtTotalToi(
                        Math.round(
                          (totals.timeOnIce / totals.gp) *
                            NHL_REGULAR_SEASON_GAMES
                        )
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatSecondsToToi(totals.atoi)}
                    </TableCell>
                    <TableCell className="border-l border-border/50 pr-4 text-right">
                      {formatPct(totals.foPct)}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* 2. NHL Extra / Real-Time Stats */}
        <Card className="overflow-hidden">
          <CardHeader className="px-4 pt-4 pb-3">
            <CardTitle>NHL extra &amp; real-time stats</CardTitle>
            <CardDescription>
              Shot attempts, blocked attempts, missed shots, faceoffs, hits,
              blocks, takeaways, giveaways, and empty-net scoring
            </CardDescription>
          </CardHeader>
          <Separator />
          <CardContent className="px-0 pt-0 pb-1">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="sticky left-0 z-10 bg-card/95 pl-4 backdrop-blur-xs">
                    Season
                  </TableHead>
                  <TableHead>Team</TableHead>
                  <TableHead className="text-right">GP</TableHead>
                  <TableHead className="text-right">SOG</TableHead>
                  <TableHead className="text-right">BA</TableHead>
                  <TableHead className="text-right">MISS</TableHead>
                  <TableHead className="text-right">TSA</TableHead>
                  <TableHead className="text-right">SThr%</TableHead>
                  <TableHead className="border-l border-border text-right">FOW</TableHead>
                  <TableHead className="text-right">FOL</TableHead>
                  <TableHead className="text-right">FO%</TableHead>
                  <TableHead className="border-l border-border text-right">HIT</TableHead>
                  <TableHead className="text-right">BLK</TableHead>
                  <TableHead className="text-right">TK</TableHead>
                  <TableHead className="text-right">GV</TableHead>
                  <TableHead className="border-l border-border pr-4 text-right">
                    ENG
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {seasons.map((s) => {
                  const sthr =
                    s.totalShotAttempts && s.totalShotAttempts > 0
                      ? s.shots / s.totalShotAttempts
                      : null;
                  return (
                    <TableRow key={s.seasonId}>
                      <TableCell className="sticky left-0 z-10 bg-card/95 pl-4 font-semibold text-foreground backdrop-blur-xs">
                        {formatSeasonLabel(s.seasonId)}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {s.teamAbbrevs}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {s.gamesPlayed}
                      </TableCell>
                      <TableCell className="text-right text-foreground">
                        {s.shots}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {s.blockedAttempts ?? "—"}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {s.missedShots ?? "—"}
                      </TableCell>
                      <TableCell className="text-right font-medium text-foreground">
                        {s.totalShotAttempts ?? "—"}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {formatPct(sthr)}
                      </TableCell>
                      <TableCell className="border-l border-border/50 text-right text-muted-foreground">
                        {s.faceoffWins ?? "—"}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {s.faceoffLosses ?? "—"}
                      </TableCell>
                      <TableCell className="text-right text-foreground">
                        {formatPct(s.faceoffWinPct)}
                      </TableCell>
                      <TableCell className="border-l border-border/50 text-right text-muted-foreground">
                        {s.hits ?? "—"}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {s.blockedShots ?? "—"}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {s.takeaways ?? "—"}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {s.giveaways ?? "—"}
                      </TableCell>
                      <TableCell className="border-l border-border/50 pr-4 text-right text-muted-foreground">
                        {s.emptyNetGoals ?? "—"}
                      </TableCell>
                    </TableRow>
                  );
                })}

                <TableRow className="bg-muted/50 font-bold hover:bg-muted/50">
                  <TableCell className="sticky left-0 z-10 bg-muted/95 pl-4 text-foreground">
                    Career
                  </TableCell>
                  <TableCell className="text-muted-foreground">NHL</TableCell>
                  <TableCell className="text-right">{totals.gp}</TableCell>
                  <TableCell className="text-right">{totals.shots}</TableCell>
                  <TableCell className="text-right">
                    {totals.blockedAttempts ?? "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    {totals.missedShots ?? "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    {totals.totalShotAttempts ?? "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    {formatPct(totals.shotsThroughPct)}
                  </TableCell>
                  <TableCell className="border-l border-border/50 text-right">
                    {totals.fow ?? "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    {totals.fol ?? "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    {formatPct(totals.foPct)}
                  </TableCell>
                  <TableCell className="border-l border-border/50 text-right">
                    {totals.hits ?? "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    {totals.blockedShots ?? "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    {totals.takeaways ?? "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    {totals.giveaways ?? "—"}
                  </TableCell>
                  <TableCell className="border-l border-border/50 pr-4 text-right">
                    {totals.emptyNetGoals ?? "—"}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* 3. On-Ice Goals & Shootouts */}
        <Card className="overflow-hidden">
          <CardHeader className="px-4 pt-4 pb-3">
            <CardTitle>On-ice goals &amp; shootouts</CardTitle>
            <CardDescription>
              Even-strength, power-play, and shorthanded on-ice goals plus
              shootout conversion
            </CardDescription>
          </CardHeader>
          <Separator />
          <CardContent className="px-0 pt-0 pb-1">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="sticky left-0 z-10 bg-card/95 pl-4 backdrop-blur-xs">
                    Season
                  </TableHead>
                  <TableHead>Team</TableHead>
                  <TableHead className="border-l border-border text-right">EV GF</TableHead>
                  <TableHead className="text-right">EV GA</TableHead>
                  <TableHead className="text-right">EV GF%</TableHead>
                  <TableHead className="border-l border-border text-right">PP GF</TableHead>
                  <TableHead className="text-right">PP GA</TableHead>
                  <TableHead className="border-l border-border text-right">SH GF</TableHead>
                  <TableHead className="text-right">SH GA</TableHead>
                  <TableHead className="border-l border-border text-right">SO Att</TableHead>
                  <TableHead className="text-right">SO G</TableHead>
                  <TableHead className="text-right">SO%</TableHead>
                  <TableHead className="pr-4 text-right">GDG</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {seasons.map((s) => (
                  <TableRow key={s.seasonId}>
                    <TableCell className="sticky left-0 z-10 bg-card/95 pl-4 font-semibold text-foreground backdrop-blur-xs">
                      {formatSeasonLabel(s.seasonId)}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {s.teamAbbrevs}
                    </TableCell>
                    <TableCell className="border-l border-border/50 text-right text-foreground">
                      {s.evGoalsFor ?? "—"}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {s.evGoalsAgainst ?? "—"}
                    </TableCell>
                    <TableCell className="text-right font-semibold text-foreground">
                      {formatPct(s.evGoalsForPct)}
                    </TableCell>
                    <TableCell className="border-l border-border/50 text-right text-muted-foreground">
                      {s.ppGoalsFor ?? "—"}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {s.ppGoalsAgainst ?? "—"}
                    </TableCell>
                    <TableCell className="border-l border-border/50 text-right text-muted-foreground">
                      {s.shGoalsFor ?? "—"}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {s.shGoalsAgainst ?? "—"}
                    </TableCell>
                    <TableCell className="border-l border-border/50 text-right text-muted-foreground">
                      {s.shootoutShots ?? "—"}
                    </TableCell>
                    <TableCell className="text-right text-foreground">
                      {s.shootoutGoals ?? "—"}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {formatPct(s.shootoutPct)}
                    </TableCell>
                    <TableCell className="pr-4 text-right text-muted-foreground">
                      {s.shootoutGdg ?? "—"}
                    </TableCell>
                  </TableRow>
                ))}

                <TableRow className="bg-muted/50 font-bold hover:bg-muted/50">
                  <TableCell className="sticky left-0 z-10 bg-muted/95 pl-4 text-foreground">
                    Career
                  </TableCell>
                  <TableCell className="text-muted-foreground">NHL</TableCell>
                  <TableCell className="border-l border-border/50 text-right">
                    {totals.evGf ?? "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    {totals.evGa ?? "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    {formatPct(totals.evGfPct)}
                  </TableCell>
                  <TableCell className="border-l border-border/50 text-right">
                    {totals.ppGf ?? "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    {totals.ppGa ?? "—"}
                  </TableCell>
                  <TableCell className="border-l border-border/50 text-right">
                    {totals.shGf ?? "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    {totals.shGa ?? "—"}
                  </TableCell>
                  <TableCell className="border-l border-border/50 text-right">
                    {totals.soShots ?? "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    {totals.soGoals ?? "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    {formatPct(totals.soPct)}
                  </TableCell>
                  <TableCell className="pr-4 text-right">
                    {totals.soGdg ?? "—"}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* Possession (Corsi/Fenwick/PDO/Zone Starts) + Rate Metrics (Per 60)     */
  /* ---------------------------------------------------------------------- */
  return (
    <div className="space-y-5">
      {/* Possession Metrics */}
      <Card className="overflow-hidden">
        <CardHeader className="px-4 pt-4 pb-3">
          <CardTitle>Possession metrics (5v5)</CardTitle>
          <CardDescription>
            Corsi (SAT), Fenwick (USAT), on-ice shooting/save % (PDO), and zone
            start percentages
          </CardDescription>
        </CardHeader>
        <Separator />
        <CardContent className="px-0 pt-0 pb-1">
          <Table>
            <TableHeader>
              <TableRow className="border-b-0 bg-muted/35 text-[0.625rem] uppercase tracking-wider hover:bg-muted/35">
                <TableHead colSpan={3} className="h-6 pl-4" />
                <TableHead colSpan={5} className="h-6 border-l border-border text-center">
                  Corsi (SAT 5v5)
                </TableHead>
                <TableHead colSpan={4} className="h-6 border-l border-border text-center">
                  Fenwick (USAT 5v5)
                </TableHead>
                <TableHead colSpan={3} className="h-6 border-l border-border text-center">
                  PDO (5v5)
                </TableHead>
                <TableHead colSpan={2} className="h-6 border-l border-border pr-4 text-center">
                  Zone Starts
                </TableHead>
              </TableRow>
              <TableRow className="hover:bg-transparent">
                <TableHead className="sticky left-0 z-10 bg-card/95 pl-4 backdrop-blur-xs">
                  Season
                </TableHead>
                <TableHead>Team</TableHead>
                <TableHead className="text-right">GP</TableHead>
                <TableHead className="border-l border-border text-right">CF</TableHead>
                <TableHead className="text-right">CA</TableHead>
                <TableHead className="text-right font-bold text-foreground">
                  <StatHeaderTooltip abbr="SAT%" label="CF%" />
                </TableHead>
                <TableHead className="text-right">
                  <StatHeaderTooltip abbr="SAT Rel" label="CF% rel" />
                </TableHead>
                <TableHead className="text-right">Close%</TableHead>
                <TableHead className="border-l border-border text-right">FF</TableHead>
                <TableHead className="text-right">FA</TableHead>
                <TableHead className="text-right font-bold text-foreground">
                  <StatHeaderTooltip abbr="USAT%" label="FF%" />
                </TableHead>
                <TableHead className="text-right">
                  <StatHeaderTooltip abbr="USAT Rel" label="FF% rel" />
                </TableHead>
                <TableHead className="border-l border-border text-right">oiSH%</TableHead>
                <TableHead className="text-right">oiSV%</TableHead>
                <TableHead className="text-right font-bold text-foreground">
                  <StatHeaderTooltip abbr="PDO" />
                </TableHead>
                <TableHead className="border-l border-border text-right">
                  <StatHeaderTooltip abbr="OZ%" label="oZS%" />
                </TableHead>
                <TableHead className="pr-4 text-right">
                  <StatHeaderTooltip abbr="DZ%" label="dZS%" />
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {seasons.map((s) => (
                <TableRow key={s.seasonId}>
                  <TableCell className="sticky left-0 z-10 bg-card/95 pl-4 font-semibold text-foreground backdrop-blur-xs">
                    {formatSeasonLabel(s.seasonId)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {s.teamAbbrevs}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {s.gamesPlayed}
                  </TableCell>
                  <TableCell className="border-l border-border/50 text-right text-muted-foreground">
                    {s.satFor ?? "—"}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {s.satAgainst ?? "—"}
                  </TableCell>
                  <TableCell className="text-right font-bold text-foreground">
                    {formatPct(s.satPct)}
                  </TableCell>
                  <TableCell
                    className={cn(
                      "text-right font-medium",
                      s.satRelative != null && s.satRelative > 0
                        ? "text-success"
                        : s.satRelative != null && s.satRelative < 0
                          ? "text-destructive"
                          : "text-muted-foreground"
                    )}
                  >
                    {fmtRelPct(s.satRelative)}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {formatPct(s.satPctClose)}
                  </TableCell>
                  <TableCell className="border-l border-border/50 text-right text-muted-foreground">
                    {s.usatFor ?? "—"}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {s.usatAgainst ?? "—"}
                  </TableCell>
                  <TableCell className="text-right font-bold text-foreground">
                    {formatPct(s.usatPct)}
                  </TableCell>
                  <TableCell
                    className={cn(
                      "text-right font-medium",
                      s.usatRelative != null && s.usatRelative > 0
                        ? "text-success"
                        : s.usatRelative != null && s.usatRelative < 0
                          ? "text-destructive"
                          : "text-muted-foreground"
                    )}
                  >
                    {fmtRelPct(s.usatRelative)}
                  </TableCell>
                  <TableCell className="border-l border-border/50 text-right text-muted-foreground">
                    {formatPct(s.onIceShootingPct)}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {formatPct(s.onIceSavePct)}
                  </TableCell>
                  <TableCell className="text-right font-bold text-foreground">
                    {fmtPdo(s.pdo)}
                  </TableCell>
                  <TableCell className="border-l border-border/50 text-right text-muted-foreground">
                    {formatPct(s.offensiveZoneStartRatio)}
                  </TableCell>
                  <TableCell className="pr-4 text-right text-muted-foreground">
                    {s.offensiveZoneStartRatio != null
                      ? formatPct(1 - s.offensiveZoneStartRatio)
                      : formatPct(s.defensiveZoneStartPct)}
                  </TableCell>
                </TableRow>
              ))}

              <TableRow className="bg-muted/50 font-bold hover:bg-muted/50">
                <TableCell className="sticky left-0 z-10 bg-muted/95 pl-4 text-foreground">
                  Career
                </TableCell>
                <TableCell className="text-muted-foreground">NHL</TableCell>
                <TableCell className="text-right">{totals.gp}</TableCell>
                <TableCell className="border-l border-border/50 text-right">
                  {totals.satFor ?? "—"}
                </TableCell>
                <TableCell className="text-right">
                  {totals.satAgainst ?? "—"}
                </TableCell>
                <TableCell className="text-right">
                  {formatPct(totals.satPct)}
                </TableCell>
                <TableCell className="text-right text-muted-foreground">—</TableCell>
                <TableCell className="text-right text-muted-foreground">—</TableCell>
                <TableCell className="border-l border-border/50 text-right">
                  {totals.usatFor ?? "—"}
                </TableCell>
                <TableCell className="text-right">
                  {totals.usatAgainst ?? "—"}
                </TableCell>
                <TableCell className="text-right">
                  {formatPct(totals.usatPct)}
                </TableCell>
                <TableCell className="text-right text-muted-foreground">—</TableCell>
                <TableCell className="border-l border-border/50 text-right text-muted-foreground">
                  —
                </TableCell>
                <TableCell className="text-right text-muted-foreground">—</TableCell>
                <TableCell className="text-right text-muted-foreground">—</TableCell>
                <TableCell className="border-l border-border/50 text-right text-muted-foreground">
                  —
                </TableCell>
                <TableCell className="pr-4 text-right text-muted-foreground">
                  —
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Rate Metrics (Per 60) */}
      <Card className="overflow-hidden">
        <CardHeader className="px-4 pt-4 pb-3">
          <CardTitle>Rate metrics (per 60 minutes)</CardTitle>
          <CardDescription>
            5v5 scoring production rates plus all-situations shot, physical, and
            possession rates per 60
          </CardDescription>
        </CardHeader>
        <Separator />
        <CardContent className="px-0 pt-0 pb-1">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="sticky left-0 z-10 bg-card/95 pl-4 backdrop-blur-xs">
                  Season
                </TableHead>
                <TableHead>Team</TableHead>
                <TableHead className="text-right">GP</TableHead>
                <TableHead className="border-l border-border text-right">
                  <StatHeaderTooltip abbr="G/60" />
                </TableHead>
                <TableHead className="text-right">
                  <StatHeaderTooltip abbr="A/60" />
                </TableHead>
                <TableHead className="text-right">A1/60</TableHead>
                <TableHead className="text-right">A2/60</TableHead>
                <TableHead className="text-right font-bold text-foreground">
                  <StatHeaderTooltip abbr="P/60" label="PTS/60" />
                </TableHead>
                <TableHead className="border-l border-border text-right">
                  <StatHeaderTooltip abbr="S/60" label="iSOG/60" />
                </TableHead>
                <TableHead className="text-right">iCF/60</TableHead>
                <TableHead className="border-l border-border text-right">
                  <StatHeaderTooltip abbr="H/60" label="HIT/60" />
                </TableHead>
                <TableHead className="text-right">
                  <StatHeaderTooltip abbr="B/60" label="BLK/60" />
                </TableHead>
                <TableHead className="text-right">TK/60</TableHead>
                <TableHead className="text-right">GV/60</TableHead>
                <TableHead className="pr-4 text-right">
                  <StatHeaderTooltip abbr="Net Pen/60" label="NetPen/60" />
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {seasons.map((s) => (
                <TableRow key={s.seasonId}>
                  <TableCell className="sticky left-0 z-10 bg-card/95 pl-4 font-semibold text-foreground backdrop-blur-xs">
                    {formatSeasonLabel(s.seasonId)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {s.teamAbbrevs}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {s.gamesPlayed}
                  </TableCell>
                  <TableCell className="border-l border-border/50 text-right text-foreground">
                    {fmtDec(s.goalsPer605v5, 2)}
                  </TableCell>
                  <TableCell className="text-right text-foreground">
                    {fmtDec(s.assistsPer605v5, 2)}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {fmtDec(s.primaryAssistsPer605v5, 2)}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {fmtDec(s.secondaryAssistsPer605v5, 2)}
                  </TableCell>
                  <TableCell className="text-right font-bold text-foreground">
                    {fmtDec(s.pointsPer605v5, 2)}
                  </TableCell>
                  <TableCell className="border-l border-border/50 text-right text-muted-foreground">
                    {fmtDec(s.individualShotsPer60, 1)}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {fmtDec(s.individualSatPer60, 1)}
                  </TableCell>
                  <TableCell className="border-l border-border/50 text-right text-muted-foreground">
                    {fmtDec(s.hitsPer60, 2)}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {fmtDec(s.blocksPer60, 2)}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {fmtDec(s.takeawaysPer60, 2)}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {fmtDec(s.giveawaysPer60, 2)}
                  </TableCell>
                  <TableCell className="pr-4 text-right text-muted-foreground">
                    {fmtDec(s.netMinorPenaltiesPer60, 2)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function GoalieDeepDiveTables({
  seasons,
  gameType,
  section,
}: {
  seasons: GoalieMergedSeasonStats[];
  gameType: 2 | 3;
  section: "standard" | "analytics";
}) {
  if (seasons.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          No NHL {gameType === 3 ? "playoff" : "regular season"} goalie stats
          available.
        </CardContent>
      </Card>
    );
  }

  if (section === "standard") {
    return (
      <Card className="overflow-hidden">
        <CardHeader className="px-4 pt-4 pb-3">
          <CardTitle>Standard &amp; quality start stats</CardTitle>
          <CardDescription>
            Season wins, save %, GAA, quality starts, complete games, and goal
            support
          </CardDescription>
        </CardHeader>
        <Separator />
        <CardContent className="px-0 pt-0 pb-1">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="sticky left-0 z-10 bg-card/95 pl-4 backdrop-blur-xs">
                  Season
                </TableHead>
                <TableHead>Team</TableHead>
                <TableHead className="text-right">GP</TableHead>
                <TableHead className="text-right">GS</TableHead>
                <TableHead className="text-right">W</TableHead>
                <TableHead className="text-right">L</TableHead>
                <TableHead className="text-right">OT</TableHead>
                <TableHead className="text-right font-bold text-foreground">
                  <StatHeaderTooltip abbr="SV%" />
                </TableHead>
                <TableHead className="text-right font-bold text-foreground">
                  <StatHeaderTooltip abbr="GAA" />
                </TableHead>
                <TableHead className="text-right">
                  <StatHeaderTooltip abbr="SO" />
                </TableHead>
                <TableHead className="border-l border-border text-right">
                  <StatHeaderTooltip abbr="QS" />
                </TableHead>
                <TableHead className="text-right">
                  <StatHeaderTooltip abbr="QS%" />
                </TableHead>
                <TableHead className="text-right">SA/60</TableHead>
                <TableHead className="pr-4 text-right">GFA</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {seasons.map((s) => (
                <TableRow key={s.seasonId}>
                  <TableCell className="sticky left-0 z-10 bg-card/95 pl-4 font-semibold text-foreground backdrop-blur-xs">
                    {formatSeasonLabel(s.seasonId)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {s.teamAbbrevs}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {s.gamesPlayed}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {s.gamesStarted}
                  </TableCell>
                  <TableCell className="text-right font-semibold text-foreground">
                    {s.wins}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {s.losses}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {s.otLosses}
                  </TableCell>
                  <TableCell className="text-right font-bold text-foreground">
                    {formatSavePct(s.savePct, s.shotsAgainst)}
                  </TableCell>
                  <TableCell className="text-right font-semibold text-foreground">
                    {formatGaa(s.gaa)}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {s.shutouts}
                  </TableCell>
                  <TableCell className="border-l border-border/50 text-right text-foreground">
                    {s.qualityStarts ?? "—"}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {formatPct(s.qualityStartsPct)}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground">
                    {fmtDec(s.shotsAgainstPer60, 1)}
                  </TableCell>
                  <TableCell className="pr-4 text-right text-muted-foreground">
                    {formatGaa(s.goalsForAverage)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader className="px-4 pt-4 pb-3">
        <CardTitle>Saves by strength &amp; shootouts</CardTitle>
        <CardDescription>
          Even-strength, power-play, shorthanded, and shootout save percentages
        </CardDescription>
      </CardHeader>
      <Separator />
      <CardContent className="px-0 pt-0 pb-1">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="sticky left-0 z-10 bg-card/95 pl-4 backdrop-blur-xs">
                Season
              </TableHead>
              <TableHead>Team</TableHead>
              <TableHead className="border-l border-border text-right">EV SA</TableHead>
              <TableHead className="text-right font-bold text-foreground">EV SV%</TableHead>
              <TableHead className="border-l border-border text-right">PP SA</TableHead>
              <TableHead className="text-right font-bold text-foreground">PP SV%</TableHead>
              <TableHead className="border-l border-border text-right">SH SA</TableHead>
              <TableHead className="text-right">SH SV%</TableHead>
              <TableHead className="border-l border-border text-right">SO W-L</TableHead>
              <TableHead className="pr-4 text-right">SO SV%</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {seasons.map((s) => (
              <TableRow key={s.seasonId}>
                <TableCell className="sticky left-0 z-10 bg-card/95 pl-4 font-semibold text-foreground backdrop-blur-xs">
                  {formatSeasonLabel(s.seasonId)}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {s.teamAbbrevs}
                </TableCell>
                <TableCell className="border-l border-border/50 text-right text-muted-foreground">
                  {s.evShotsAgainst ?? "—"}
                </TableCell>
                <TableCell className="text-right font-bold text-foreground">
                  {formatSavePct(s.evSavePct, s.evShotsAgainst)}
                </TableCell>
                <TableCell className="border-l border-border/50 text-right text-muted-foreground">
                  {s.ppShotsAgainst ?? "—"}
                </TableCell>
                <TableCell className="text-right font-bold text-foreground">
                  {formatSavePct(s.ppSavePct, s.ppShotsAgainst)}
                </TableCell>
                <TableCell className="border-l border-border/50 text-right text-muted-foreground">
                  {s.shShotsAgainst ?? "—"}
                </TableCell>
                <TableCell className="text-right text-muted-foreground">
                  {formatSavePct(s.shSavePct, s.shShotsAgainst)}
                </TableCell>
                <TableCell className="border-l border-border/50 text-right text-muted-foreground">
                  {s.shootoutWins != null || s.shootoutLosses != null
                    ? `${s.shootoutWins ?? 0}-${s.shootoutLosses ?? 0}`
                    : "—"}
                </TableCell>
                <TableCell className="pr-4 text-right font-semibold text-foreground">
                  {formatSavePct(s.shootoutSavePct, s.shootoutShotsAgainst)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

export function PlayerAdvancedStats({
  playerId,
  isGoalie,
  section,
  initialRegularSeason,
}: {
  playerId: number;
  isGoalie: boolean;
  section: "standard" | "analytics";
  initialRegularSeason: PlayerAdvancedStatsPayload | null;
}) {
  const [gameType, setGameType] = useState<2 | 3>(2);

  const roleParam = isGoalie ? "G" : "S";
  const key = `${playerAdvancedKey(playerId, gameType)}&role=${roleParam}`;

  const { data, isLoading } = useSWR<PlayerAdvancedStatsPayload>(
    key,
    jsonFetcher,
    {
      fallbackData:
        gameType === 2 && initialRegularSeason
          ? initialRegularSeason
          : undefined,
      revalidateOnFocus: false,
      dedupingInterval: 60000,
    }
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="xs"
            variant={gameType === 2 ? "default" : "outline"}
            onClick={() => setGameType(2)}
          >
            Regular season
          </Button>
          <Button
            type="button"
            size="xs"
            variant={gameType === 3 ? "default" : "outline"}
            onClick={() => setGameType(3)}
          >
            Playoffs
          </Button>
          {isLoading && (
            <Badge variant="muted" className="gap-1">
              <Loader2 className="size-3 animate-spin" />
              Loading…
            </Badge>
          )}
        </div>

        <span className="text-[0.6875rem] text-muted-foreground">
          Official NHL Stats REST API
        </span>
      </div>

      {isLoading && !data ? (
        <div className="space-y-4">
          <Skeleton className="h-72 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      ) : data?.isGoalie ? (
        <GoalieDeepDiveTables
          seasons={data.goalieSeasons}
          gameType={gameType}
          section={section}
        />
      ) : (
        <SkaterDeepDiveTables
          seasons={data?.skaterSeasons ?? []}
          gameType={gameType}
          section={section}
        />
      )}
    </div>
  );
}
