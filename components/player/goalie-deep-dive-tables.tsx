"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { StatHeaderTooltip } from "@/components/ui/stat-tooltip";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  formatGaa,
  formatPct,
  formatSavePct,
  formatSeasonLabel,
} from "@/lib/formatters";
import type { GoalieMergedSeasonStats } from "@/lib/nhl";

function fmtDec(val: number | null | undefined, digits = 1): string {
  if (val == null || Number.isNaN(val)) return "—";
  return val.toFixed(digits);
}

export function GoalieDeepDiveTables({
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
