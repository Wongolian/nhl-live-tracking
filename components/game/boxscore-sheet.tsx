"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  formatPct,
  formatPlusMinus,
  formatSavePct,
  parseToiSeconds,
} from "@/lib/formatters";
import type {
  NhlBoxscoreGoalie,
  NhlBoxscoreSkater,
  NhlRightRailScratch,
  NhlTeamBoxscoreStats,
  NhlTeamSummary,
} from "@/lib/nhl";
import { getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";

type SheetSortKey =
  | "sweaterNumber"
  | "goals"
  | "assists"
  | "points"
  | "plusMinus"
  | "pim"
  | "toi"
  | "shifts"
  | "powerPlayGoals"
  | "sog"
  | "blockedShots"
  | "hits"
  | "giveaways"
  | "takeaways"
  | "faceoffWinningPctg";

const SHEET_COLS: { key: SheetSortKey; label: string }[] = [
  { key: "goals", label: "G" },
  { key: "assists", label: "A" },
  { key: "points", label: "P" },
  { key: "plusMinus", label: "+/-" },
  { key: "pim", label: "PIM" },
  { key: "toi", label: "TOI" },
  { key: "shifts", label: "SHFT" },
  { key: "powerPlayGoals", label: "PPG" },
  { key: "sog", label: "S" },
  { key: "blockedShots", label: "BLK" },
  { key: "hits", label: "HITS" },
  { key: "giveaways", label: "GV" },
  { key: "takeaways", label: "TK" },
  { key: "faceoffWinningPctg", label: "FO%" },
];

function getVal(p: NhlBoxscoreSkater, key: SheetSortKey): number {
  if (key === "toi") return parseToiSeconds(p.toi);
  return Number(p[key] ?? 0);
}

function SkaterGroupTable({
  label,
  skaters,
  showPosition,
}: {
  label: string;
  skaters: NhlBoxscoreSkater[];
  showPosition: boolean;
}) {
  const [sortKey, setSortKey] = useState<SheetSortKey>("points");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const sorted = useMemo(() => {
    const dir = sortDir === "asc" ? 1 : -1;
    return [...skaters].sort((a, b) => {
      const diff = getVal(a, sortKey) - getVal(b, sortKey);
      if (diff !== 0) return diff * dir;
      return (
        (b.points ?? 0) - (a.points ?? 0) ||
        parseToiSeconds(b.toi) - parseToiSeconds(a.toi)
      );
    });
  }, [skaters, sortKey, sortDir]);

  const toggleSort = (key: SheetSortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  if (sorted.length === 0) return null;

  return (
    <Card className="min-w-0 overflow-hidden">
      <CardHeader className="px-4 pt-3.5 pb-2">
        <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          {label}
        </CardTitle>
      </CardHeader>
      <CardContent className="min-w-0 px-0 pt-0 pb-1">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-9 pl-4 pr-1">#</TableHead>
              <TableHead className="sticky left-0 z-10 min-w-[132px] bg-card/95 pr-2 backdrop-blur-xs">
                Player
              </TableHead>
              {showPosition && (
                <TableHead className="px-1.5 text-center">POS</TableHead>
              )}
              {SHEET_COLS.map((col, idx) => {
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
                      idx === SHEET_COLS.length - 1 && "pr-4"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      className={cn(
                        "inline-flex cursor-pointer items-center gap-0.5 rounded px-1 py-0.5 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        isActive
                          ? "font-bold text-foreground"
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
            {sorted.map((p) => (
              <TableRow key={p.playerId}>
                <TableCell className="pl-4 pr-1 text-muted-foreground">
                  {p.sweaterNumber ?? "—"}
                </TableCell>
                <TableCell className="sticky left-0 z-10 max-w-[160px] truncate bg-card/95 pr-2 font-semibold text-foreground backdrop-blur-xs">
                  <Link
                    href={`/player/${p.playerId}`}
                    className="hover:text-primary hover:underline"
                  >
                    {p.name?.default}
                  </Link>
                </TableCell>
                {showPosition && (
                  <TableCell className="px-1.5 text-center text-muted-foreground">
                    {p.position ?? "—"}
                  </TableCell>
                )}
                <TableCell className="px-1.5 text-right text-foreground">
                  {p.goals ?? 0}
                </TableCell>
                <TableCell className="px-1.5 text-right text-foreground">
                  {p.assists ?? 0}
                </TableCell>
                <TableCell className="px-1.5 text-right font-bold text-foreground">
                  {p.points ?? 0}
                </TableCell>
                <TableCell
                  className={cn(
                    "px-1.5 text-right",
                    (p.plusMinus ?? 0) > 0
                      ? "text-success"
                      : (p.plusMinus ?? 0) < 0
                        ? "text-destructive"
                        : "text-muted-foreground"
                  )}
                >
                  {formatPlusMinus(p.plusMinus)}
                </TableCell>
                <TableCell className="px-1.5 text-right text-muted-foreground">
                  {p.pim ?? 0}
                </TableCell>
                <TableCell className="px-1.5 text-right text-foreground">
                  {p.toi ?? "—"}
                </TableCell>
                <TableCell className="px-1.5 text-right text-muted-foreground">
                  {p.shifts ?? 0}
                </TableCell>
                <TableCell className="px-1.5 text-right text-muted-foreground">
                  {p.powerPlayGoals ?? 0}
                </TableCell>
                <TableCell className="px-1.5 text-right text-foreground">
                  {p.sog ?? 0}
                </TableCell>
                <TableCell className="px-1.5 text-right text-muted-foreground">
                  {p.blockedShots ?? 0}
                </TableCell>
                <TableCell className="px-1.5 text-right text-muted-foreground">
                  {p.hits ?? 0}
                </TableCell>
                <TableCell className="px-1.5 text-right text-muted-foreground">
                  {p.giveaways ?? 0}
                </TableCell>
                <TableCell className="px-1.5 text-right text-muted-foreground">
                  {p.takeaways ?? 0}
                </TableCell>
                <TableCell className="pl-1.5 pr-4 text-right text-muted-foreground">
                  {p.faceoffWinningPctg != null && p.faceoffWinningPctg > 0
                    ? formatPct(p.faceoffWinningPctg)
                    : "—"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function GoalieGroupTable({ goalies }: { goalies: NhlBoxscoreGoalie[] }) {
  if (goalies.length === 0) return null;

  return (
    <Card className="min-w-0 overflow-hidden">
      <CardHeader className="px-4 pt-3.5 pb-2">
        <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Goalies
        </CardTitle>
      </CardHeader>
      <CardContent className="min-w-0 px-0 pt-0 pb-1">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-9 pl-4 pr-1">#</TableHead>
              <TableHead className="sticky left-0 z-10 min-w-[132px] bg-card/95 pr-2 backdrop-blur-xs">
                Goalie
              </TableHead>
              <TableHead className="text-right">SA</TableHead>
              <TableHead className="text-right">SV</TableHead>
              <TableHead className="text-right">GA</TableHead>
              <TableHead className="text-right">EV GA</TableHead>
              <TableHead className="text-right">PP GA</TableHead>
              <TableHead className="text-right">SH GA</TableHead>
              <TableHead className="text-right font-bold text-foreground">
                SV%
              </TableHead>
              <TableHead className="pr-4 text-right">TOI</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {goalies.map((g) => (
              <TableRow key={g.playerId}>
                <TableCell className="pl-4 pr-1 text-muted-foreground">
                  {g.sweaterNumber ?? "—"}
                </TableCell>
                <TableCell className="sticky left-0 z-10 bg-card/95 pr-2 font-semibold text-foreground backdrop-blur-xs">
                  <span className="inline-flex items-center gap-1.5">
                    <Link
                      href={`/player/${g.playerId}`}
                      className="hover:text-primary hover:underline"
                    >
                      {g.name?.default}
                    </Link>
                    {g.decision && (
                      <Badge
                        variant={g.decision === "W" ? "success" : "secondary"}
                        className="px-1.5 py-0 text-[10px]"
                      >
                        {g.decision}
                      </Badge>
                    )}
                  </span>
                </TableCell>
                <TableCell className="text-right text-foreground">
                  {g.shotsAgainst ?? 0}
                </TableCell>
                <TableCell className="text-right text-foreground">
                  {g.saves ?? 0}
                </TableCell>
                <TableCell className="text-right text-foreground">
                  {g.goalsAgainst ?? 0}
                </TableCell>
                <TableCell className="text-right text-muted-foreground">
                  {g.evenStrengthGoalsAgainst ?? 0}
                </TableCell>
                <TableCell className="text-right text-muted-foreground">
                  {g.powerPlayGoalsAgainst ?? 0}
                </TableCell>
                <TableCell className="text-right text-muted-foreground">
                  {g.shorthandedGoalsAgainst ?? 0}
                </TableCell>
                <TableCell className="text-right font-bold text-foreground">
                  {formatSavePct(g.savePctg, g.shotsAgainst ?? 0)}
                </TableCell>
                <TableCell className="pr-4 text-right text-muted-foreground">
                  {g.toi ?? "00:00"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

export function BoxscoreSheet({
  awayTeam,
  homeTeam,
  awayStats,
  homeStats,
  awayScratches = [],
  homeScratches = [],
}: {
  awayTeam?: NhlTeamSummary | null;
  homeTeam?: NhlTeamSummary | null;
  awayStats?: NhlTeamBoxscoreStats;
  homeStats?: NhlTeamBoxscoreStats;
  awayScratches?: NhlRightRailScratch[];
  homeScratches?: NhlRightRailScratch[];
}) {
  const isDark = useIsDarkTheme();
  const [selectedSide, setSelectedSide] = useState<"away" | "home">("away");

  const awayLogo =
    getTeamLogoUrl(awayTeam?.abbrev, isDark ? "dark" : "light") ||
    awayTeam?.logo;
  const homeLogo =
    getTeamLogoUrl(homeTeam?.abbrev, isDark ? "dark" : "light") ||
    homeTeam?.logo;

  const activeStats = selectedSide === "away" ? awayStats : homeStats;
  const activeScratches =
    selectedSide === "away" ? awayScratches : homeScratches;

  return (
    <div className="min-w-0 space-y-4">
      {/* NHL.com Game Sheet Header + Team Segmented Switcher */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold tracking-tight text-foreground">
            Game Sheet
          </h2>
          <p className="text-xs text-muted-foreground">
            Click any stat column to sort • Click any player for their profile
          </p>
        </div>

        <div
          role="group"
          aria-label="Select team boxscore"
          className="inline-grid w-full grid-cols-2 rounded-xl border border-border bg-muted/60 p-1 sm:w-auto sm:min-w-[290px]"
        >
          {[
            { side: "away" as const, team: awayTeam, logo: awayLogo },
            { side: "home" as const, team: homeTeam, logo: homeLogo },
          ].map(({ side, team, logo }) => {
            const active = selectedSide === side;
            return (
              <button
                key={side}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedSide(side)}
                className={cn(
                  "inline-flex h-8 cursor-pointer items-center justify-center gap-2 rounded-lg px-3 text-xs font-bold transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "bg-foreground text-background shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {logo && (
                  <Image
                    src={logo}
                    alt=""
                    width={16}
                    height={16}
                    unoptimized
                    className="size-4 shrink-0 object-contain"
                  />
                )}
                <span className="truncate">
                  {team?.commonName?.default ?? team?.abbrev}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <SkaterGroupTable
        label="Forwards"
        skaters={activeStats?.forwards ?? []}
        showPosition
      />

      <SkaterGroupTable
        label="Defensemen"
        skaters={activeStats?.defense ?? []}
        showPosition={false}
      />

      <GoalieGroupTable goalies={activeStats?.goalies ?? []} />

      {activeScratches.length > 0 && (
        <Card>
          <CardContent className="flex flex-wrap items-center gap-x-2 gap-y-1 px-4 py-3 text-xs">
            <span className="font-bold text-muted-foreground">Scratches:</span>
            <Separator orientation="vertical" className="h-3.5" />
            {activeScratches.map((s, idx) => {
              const name = `${s.firstName?.default ?? ""} ${
                s.lastName?.default ?? ""
              }`.trim();
              return (
                <span key={s.id} className="inline-flex items-center">
                  <Link
                    href={`/player/${s.id}`}
                    className="font-medium text-foreground hover:text-primary hover:underline"
                  >
                    {name}
                  </Link>
                  {idx < activeScratches.length - 1 && (
                    <span className="text-muted-foreground">,</span>
                  )}
                </span>
              );
            })}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
