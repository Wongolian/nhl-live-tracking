"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TeamLogoBadge } from "@/components/ui/team-logo-badge";
import {
  formatGaa,
  formatPlusMinus,
  formatSavePct,
  formatSecondsToToi,
  parseToiSeconds,
} from "@/lib/formatters";
import type { NhlPlayerGameLogEntry } from "@/lib/nhl";
import { cn } from "@/lib/utils";

interface MonthGroup {
  key: string; // YYYY-MM
  label: string; // December 2026
  shortLabel: string; // Dec '26
  games: NhlPlayerGameLogEntry[];
  // Skater aggregates
  gp: number;
  goals: number;
  assists: number;
  points: number;
  plusMinus: number;
  shots: number;
  ppg: number;
  pim: number;
  avgToiSeconds: number;
  // Goalie aggregates
  wins: number;
  losses: number;
  otLosses: number;
  shotsAgainst: number;
  goalsAgainst: number;
  shutouts: number;
  savePct: number | null;
  gaa: number | null;
}

function formatMonthMeta(ym: string): { label: string; shortLabel: string } {
  const [y, m] = ym.split("-").map(Number);
  if (!y || !m) return { label: ym, shortLabel: ym };
  const date = new Date(Date.UTC(y, m - 1, 15));
  const label = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
  const shortLabel = new Intl.DateTimeFormat("en-US", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  }).format(date);
  return { label, shortLabel };
}

export function PlayerGameLog({
  games,
  isGoalie,
}: {
  games: NhlPlayerGameLogEntry[];
  isGoalie: boolean;
}) {
  const [selectedMonth, setSelectedMonth] = useState<string>("all");

  const monthGroups = useMemo<MonthGroup[]>(() => {
    const map = new Map<string, NhlPlayerGameLogEntry[]>();
    for (const g of games) {
      const ym = g.gameDate?.slice(0, 7) || "unknown";
      if (!map.has(ym)) map.set(ym, []);
      map.get(ym)!.push(g);
    }

    return Array.from(map.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([key, list]) => {
        const { label, shortLabel } = formatMonthMeta(key);
        let goals = 0;
        let assists = 0;
        let points = 0;
        let plusMinus = 0;
        let shots = 0;
        let ppg = 0;
        let pim = 0;
        let totalToiSec = 0;
        let wins = 0;
        let losses = 0;
        let otLosses = 0;
        let shotsAgainst = 0;
        let goalsAgainst = 0;
        let shutouts = 0;

        for (const g of list) {
          goals += g.goals ?? 0;
          assists += g.assists ?? 0;
          points += g.points ?? 0;
          plusMinus += g.plusMinus ?? 0;
          shots += g.shots ?? 0;
          ppg += g.powerPlayGoals ?? 0;
          pim += g.pim ?? 0;
          totalToiSec += parseToiSeconds(g.toi);

          if (g.decision === "W") wins += 1;
          else if (g.decision === "L") losses += 1;
          else if (g.decision === "O" || g.decision === "OTL") otLosses += 1;
          shotsAgainst += g.shotsAgainst ?? 0;
          goalsAgainst += g.goalsAgainst ?? 0;
          shutouts += g.shutouts ?? 0;
        }

        const gp = list.length;
        const avgToiSeconds = gp > 0 ? totalToiSec / gp : 0;
        const savePct =
          shotsAgainst > 0
            ? (shotsAgainst - goalsAgainst) / shotsAgainst
            : null;
        const gaa = totalToiSec > 0 ? (goalsAgainst * 3600) / totalToiSec : null;

        return {
          key,
          label,
          shortLabel,
          games: list,
          gp,
          goals,
          assists,
          points,
          plusMinus,
          shots,
          ppg,
          pim,
          avgToiSeconds,
          wins,
          losses,
          otLosses,
          shotsAgainst,
          goalsAgainst,
          shutouts,
          savePct,
          gaa,
        };
      });
  }, [games]);

  const visibleGroups =
    selectedMonth === "all"
      ? monthGroups
      : monthGroups.filter((g) => g.key === selectedMonth);

  if (games.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          No current-season games logged yet.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      {/* Monthly Splits Summary Table */}
      {monthGroups.length > 1 && (
        <Card className="overflow-hidden">
          <CardHeader className="px-4 pt-4 pb-2.5">
            <CardTitle>Monthly splits</CardTitle>
            <CardDescription>
              Performance broken down by month — click any month to filter below
            </CardDescription>
          </CardHeader>
          <CardContent className="px-0 pt-0 pb-2">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="sticky left-0 z-10 bg-card/95 pl-4 backdrop-blur-xs">
                    Month
                  </TableHead>
                  <TableHead className="text-right">GP</TableHead>
                  {isGoalie ? (
                    <>
                      <TableHead className="text-right">W-L-OT</TableHead>
                      <TableHead className="text-right">SA</TableHead>
                      <TableHead className="text-right">GA</TableHead>
                      <TableHead className="text-right">SV%</TableHead>
                      <TableHead className="text-right">GAA</TableHead>
                      <TableHead className="pr-4 text-right">SO</TableHead>
                    </>
                  ) : (
                    <>
                      <TableHead className="text-right">G</TableHead>
                      <TableHead className="text-right">A</TableHead>
                      <TableHead className="text-right">PTS</TableHead>
                      <TableHead className="text-right">+/-</TableHead>
                      <TableHead className="text-right">PPG</TableHead>
                      <TableHead className="text-right">SOG</TableHead>
                      <TableHead className="text-right">PIM</TableHead>
                      <TableHead className="pr-4 text-right">ATOI</TableHead>
                    </>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {monthGroups.map((m) => {
                  const isActive = selectedMonth === m.key;
                  return (
                    <TableRow
                      key={m.key}
                      onClick={() => setSelectedMonth(isActive ? "all" : m.key)}
                      className={cn(
                        "cursor-pointer",
                        isActive && "bg-primary/8 hover:bg-primary/12",
                      )}
                    >
                      <TableCell className="sticky left-0 z-10 bg-card/95 pl-4 font-semibold text-foreground backdrop-blur-xs">
                        {m.label}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {m.gp}
                      </TableCell>
                      {isGoalie ? (
                        <>
                          <TableCell className="text-right font-medium text-foreground">
                            {m.wins}-{m.losses}-{m.otLosses}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {m.shotsAgainst}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {m.goalsAgainst}
                          </TableCell>
                          <TableCell className="text-right font-bold text-foreground">
                            {formatSavePct(m.savePct, m.shotsAgainst)}
                          </TableCell>
                          <TableCell className="text-right font-semibold text-foreground">
                            {formatGaa(m.gaa)}
                          </TableCell>
                          <TableCell className="pr-4 text-right text-muted-foreground">
                            {m.shutouts}
                          </TableCell>
                        </>
                      ) : (
                        <>
                          <TableCell className="text-right text-foreground">
                            {m.goals}
                          </TableCell>
                          <TableCell className="text-right text-foreground">
                            {m.assists}
                          </TableCell>
                          <TableCell className="text-right font-bold text-foreground">
                            {m.points}
                          </TableCell>
                          <TableCell
                            className={cn(
                              "text-right font-medium",
                              m.plusMinus > 0
                                ? "text-success"
                                : m.plusMinus < 0
                                  ? "text-destructive"
                                  : "text-muted-foreground",
                            )}
                          >
                            {formatPlusMinus(m.plusMinus)}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {m.ppg}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {m.shots}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {m.pim}
                          </TableCell>
                          <TableCell className="pr-4 text-right text-muted-foreground">
                            {formatSecondsToToi(m.avgToiSeconds)}
                          </TableCell>
                        </>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Month Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          type="button"
          size="xs"
          variant={selectedMonth === "all" ? "default" : "outline"}
          onClick={() => setSelectedMonth("all")}
        >
          All months ({games.length} GP)
        </Button>
        {monthGroups.map((m) => (
          <Button
            key={m.key}
            type="button"
            size="xs"
            variant={selectedMonth === m.key ? "default" : "outline"}
            onClick={() => setSelectedMonth(m.key)}
            className="tabular-nums"
          >
            {m.shortLabel} ({m.gp})
          </Button>
        ))}
      </div>

      {/* Per-Month Game Log Cards */}
      <div className="space-y-4">
        {visibleGroups.map((month) => (
          <Card key={month.key} className="overflow-hidden">
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 px-4 pt-3.5 pb-3">
              <div>
                <CardTitle className="text-sm">{month.label}</CardTitle>
                <CardDescription className="mt-0.5 tabular-nums">
                  {month.gp} {month.gp === 1 ? "game" : "games"} played
                </CardDescription>
              </div>
              <Badge variant="secondary" className="tabular-nums">
                {isGoalie
                  ? `${month.wins}-${month.losses}-${month.otLosses} • ${formatSavePct(month.savePct, month.shotsAgainst)} SV% • ${formatGaa(month.gaa)} GAA`
                  : `${month.goals}G, ${month.assists}A, ${month.points} PTS (${formatPlusMinus(month.plusMinus)})`}
              </Badge>
            </CardHeader>

            <Separator />

            <CardContent className="px-0 pt-0 pb-1">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="sticky left-0 z-10 bg-card/95 pl-4 backdrop-blur-xs">
                      Date
                    </TableHead>
                    <TableHead>Opponent</TableHead>
                    <TableHead>Result</TableHead>
                    {isGoalie ? (
                      <>
                        <TableHead className="text-center">Dec</TableHead>
                        <TableHead className="text-right">SA</TableHead>
                        <TableHead className="text-right">GA</TableHead>
                        <TableHead className="text-right">SV%</TableHead>
                        <TableHead className="pr-4 text-right">TOI</TableHead>
                      </>
                    ) : (
                      <>
                        <TableHead className="text-right">G</TableHead>
                        <TableHead className="text-right">A</TableHead>
                        <TableHead className="text-right">P</TableHead>
                        <TableHead className="text-right">+/-</TableHead>
                        <TableHead className="text-right">SOG</TableHead>
                        <TableHead className="text-right">PPG</TableHead>
                        <TableHead className="text-right">PIM</TableHead>
                        <TableHead className="text-right">SHF</TableHead>
                        <TableHead className="pr-4 text-right">TOI</TableHead>
                      </>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {month.games.map((g) => (
                    <TableRow key={g.gameId}>
                      <TableCell className="sticky left-0 z-10 bg-card/95 pl-4 font-medium backdrop-blur-xs">
                        <Link
                          href={`/game/${g.gameId}`}
                          className="text-primary hover:underline"
                        >
                          {g.gameDate}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <div className="inline-flex items-center gap-2 font-medium text-foreground">
                          <span className="w-5 text-[0.6875rem] text-muted-foreground">
                            {g.homeRoadFlag === "R" ? "@" : "vs"}
                          </span>
                          {g.opponentAbbrev && (
                            <TeamLogoBadge
                              abbrev={g.opponentAbbrev}
                              size="xs"
                              alt={g.opponentAbbrev}
                            />
                          )}
                          <span className="font-semibold">
                            {g.opponentAbbrev ?? "—"}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="font-medium tabular-nums">
                        {g.teamScore != null && g.opponentScore != null ? (
                          <span
                            className={
                              g.teamScore > g.opponentScore
                                ? "text-emerald-700 dark:text-emerald-400"
                                : undefined
                            }
                          >
                            {g.teamScore > g.opponentScore
                              ? "W"
                              : g.teamScore === g.opponentScore
                                ? "T"
                                : "L"}{" "}
                            {g.teamScore}–{g.opponentScore}
                            {g.periodType && g.periodType !== "REG"
                              ? " " + g.periodType
                              : ""}
                          </span>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      {isGoalie ? (
                        <>
                          <TableCell className="text-center">
                            {g.decision ? (
                              <Badge
                                variant={
                                  g.decision === "W"
                                    ? "success"
                                    : g.decision === "O"
                                      ? "warning"
                                      : "secondary"
                                }
                                className="px-1.5 py-0 text-[0.625rem]"
                              >
                                {g.decision}
                              </Badge>
                            ) : (
                              "—"
                            )}
                          </TableCell>
                          <TableCell className="text-right text-foreground">
                            {g.shotsAgainst ?? 0}
                          </TableCell>
                          <TableCell className="text-right text-foreground">
                            {g.goalsAgainst ?? 0}
                          </TableCell>
                          <TableCell className="text-right font-semibold text-foreground">
                            {formatSavePct(g.savePctg, g.shotsAgainst)}
                          </TableCell>
                          <TableCell className="pr-4 text-right text-muted-foreground">
                            {g.toi ?? "—"}
                          </TableCell>
                        </>
                      ) : (
                        <>
                          <TableCell className="text-right text-foreground">
                            {g.goals ?? 0}
                          </TableCell>
                          <TableCell className="text-right text-foreground">
                            {g.assists ?? 0}
                          </TableCell>
                          <TableCell className="text-right font-bold text-foreground">
                            {g.points ?? 0}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {formatPlusMinus(g.plusMinus)}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {g.shots ?? 0}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {g.powerPlayGoals ?? 0}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {g.pim ?? 0}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {g.shifts ?? "—"}
                          </TableCell>
                          <TableCell className="pr-4 text-right text-muted-foreground">
                            {g.toi ?? "—"}
                          </TableCell>
                        </>
                      )}
                    </TableRow>
                  ))}

                  {/* Month Total footer row */}
                  <TableRow className="bg-muted/45 font-semibold hover:bg-muted/45">
                    <TableCell className="sticky left-0 z-10 bg-muted/95 pl-4 text-foreground">
                      Month total
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {month.gp} GP
                    </TableCell>
                    <TableCell />
                    {isGoalie ? (
                      <>
                        <TableCell className="text-center text-foreground">
                          {month.wins}-{month.losses}-{month.otLosses}
                        </TableCell>
                        <TableCell className="text-right text-foreground">
                          {month.shotsAgainst}
                        </TableCell>
                        <TableCell className="text-right text-foreground">
                          {month.goalsAgainst}
                        </TableCell>
                        <TableCell className="text-right font-bold text-foreground">
                          {formatSavePct(month.savePct, month.shotsAgainst)}
                        </TableCell>
                        <TableCell className="pr-4 text-right text-muted-foreground">
                          {formatGaa(month.gaa)} GAA
                        </TableCell>
                      </>
                    ) : (
                      <>
                        <TableCell className="text-right text-foreground">
                          {month.goals}
                        </TableCell>
                        <TableCell className="text-right text-foreground">
                          {month.assists}
                        </TableCell>
                        <TableCell className="text-right font-bold text-foreground">
                          {month.points}
                        </TableCell>
                        <TableCell className="text-right text-foreground">
                          {formatPlusMinus(month.plusMinus)}
                        </TableCell>
                        <TableCell className="text-right text-foreground">
                          {month.shots}
                        </TableCell>
                        <TableCell className="text-right text-foreground">
                          {month.ppg}
                        </TableCell>
                        <TableCell className="text-right text-foreground">
                          {month.pim}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          —
                        </TableCell>
                        <TableCell className="pr-4 text-right text-foreground">
                          {formatSecondsToToi(month.avgToiSeconds)}
                        </TableCell>
                      </>
                    )}
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
