"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { NhlStandingsTeam } from "@/lib/nhl";
import { calculatePointsPace } from "@/lib/schedule-strength";
import { StatHeaderTooltip } from "@/components/ui/stat-tooltip";
import { TeamLogoBadge } from "@/components/ui/team-logo-badge";
import { getTeamBarColor, getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";

type StandingsSortKey =
  | "default"
  | "gamesPlayed"
  | "wins"
  | "losses"
  | "otLosses"
  | "points"
  | "pace"
  | "pointPctg"
  | "regulationWins"
  | "regulationPlusOtWins"
  | "goalFor"
  | "goalAgainst"
  | "goalDifferential";

interface StandingsTableProps {
  title: string;
  subtitle?: string;
  teams: NhlStandingsTeam[];
  favoriteTeam: string | null;
  cutlineAfterIndex?: number;
  cutlineLabel?: string;
  allowSort?: boolean;
}

const SORTABLE_COLS: { key: StandingsSortKey; label: string }[] = [
  { key: "gamesPlayed", label: "GP" },
  { key: "wins", label: "W" },
  { key: "losses", label: "L" },
  { key: "otLosses", label: "OT" },
  { key: "points", label: "PTS" },
  { key: "pace", label: "PACE" },
  { key: "pointPctg", label: "P%" },
  { key: "regulationWins", label: "RW" },
  { key: "regulationPlusOtWins", label: "ROW" },
  { key: "goalFor", label: "GF" },
  { key: "goalAgainst", label: "GA" },
  { key: "goalDifferential", label: "DIFF" },
];

export function StandingsTable({
  title,
  subtitle,
  teams,
  favoriteTeam,
  cutlineAfterIndex,
  cutlineLabel = "Playoff cutline",
  allowSort = true,
}: StandingsTableProps) {
  const isDark = useIsDarkTheme();
  const [sortKey, setSortKey] = useState<StandingsSortKey>("default");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const sortedTeams = useMemo(() => {
    if (!allowSort || sortKey === "default") return teams;
    const dir = sortDir === "asc" ? 1 : -1;
    return [...teams].sort((a, b) => {
      const aVal =
        sortKey === "pace"
          ? (calculatePointsPace(a.points, a.gamesPlayed) ?? 0)
          : Number(a[sortKey] ?? 0);
      const bVal =
        sortKey === "pace"
          ? (calculatePointsPace(b.points, b.gamesPlayed) ?? 0)
          : Number(b[sortKey] ?? 0);
      const diff = aVal - bVal;
      if (diff !== 0) return diff * dir;
      return b.points - a.points;
    });
  }, [teams, sortKey, sortDir, allowSort]);

  const handleSort = (key: StandingsSortKey) => {
    if (!allowSort) return;
    if (sortKey === key) {
      if (sortDir === "desc") {
        setSortDir("asc");
      } else {
        setSortKey("default");
        setSortDir("desc");
      }
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  return (
    <Card className="min-w-0 overflow-hidden">
      <CardHeader className="flex-row items-baseline justify-between gap-2 px-4 pt-3.5 pb-2.5">
        <CardTitle className="text-sm font-semibold">{title}</CardTitle>
        {subtitle && (
          <span className="text-xs text-muted-foreground">{subtitle}</span>
        )}
      </CardHeader>

      <CardContent className="min-w-0 px-0 pt-0 pb-2">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-8 pl-4 pr-1 text-center">#</TableHead>
              <TableHead className="sticky left-0 z-10 min-w-42 bg-card/95 pr-3 backdrop-blur-xs">
                Team
              </TableHead>
              {SORTABLE_COLS.map((col) => {
                const isActive = allowSort && sortKey === col.key;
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
                      "px-2 text-right",
                      col.key === "points" && "font-bold text-foreground"
                    )}
                  >
                    {allowSort ? (
                      <button
                        type="button"
                        onClick={() => handleSort(col.key)}
                        className={cn(
                          "inline-flex cursor-pointer items-center gap-0.5 rounded px-1 py-0.5 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          isActive
                            ? "font-bold text-foreground"
                            : "hover:text-foreground"
                        )}
                      >
                        <StatHeaderTooltip abbr={col.label} />
                        {isActive &&
                          (sortDir === "desc" ? (
                            <ArrowDown className="size-3" />
                          ) : (
                            <ArrowUp className="size-3" />
                          ))}
                      </button>
                    ) : (
                      <StatHeaderTooltip abbr={col.label} />
                    )}
                  </TableHead>
                );
              })}
              <TableHead className="px-2 text-right">HOME</TableHead>
              <TableHead className="px-2 text-right">AWAY</TableHead>
              <TableHead className="px-2 text-right">
                <StatHeaderTooltip abbr="L10" />
              </TableHead>
              <TableHead className="pl-2 pr-4 text-right">STRK</TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {sortedTeams.map((team, idx) => {
              const abbrev = team.teamAbbrev.default ?? "";
              const isFav = favoriteTeam === abbrev;
              const logo =
                getTeamLogoUrl(abbrev, isDark ? "dark" : "light") ||
                (isDark ? team.teamLogoDark : team.teamLogo);
              const barColor = getTeamBarColor(abbrev, isDark);
              const showCutline =
                sortKey === "default" &&
                cutlineAfterIndex != null &&
                idx === cutlineAfterIndex;

              const streak =
                team.streakCode && team.streakCount
                  ? `${team.streakCode}${team.streakCount}`
                  : "—";

              return (
                <TableRow
                  key={abbrev}
                  className={cn(
                    isFav && "[&>td]:bg-primary/6 hover:[&>td]:bg-primary/10",
                    showCutline &&
                      "[&>td]:border-b-2 [&>td]:border-dashed [&>td]:border-primary/60"
                  )}
                >
                  <TableCell className="pl-4 pr-1 text-center font-medium text-muted-foreground">
                    {idx + 1}
                  </TableCell>
                  <TableCell className="sticky left-0 z-10 bg-card/95 pr-3 backdrop-blur-xs">
                    <Link
                      href={`/teams/${abbrev}`}
                      className="group inline-flex max-w-52 items-center gap-2.5 font-semibold text-foreground hover:text-primary"
                    >
                      <span
                        className="h-5 w-1 shrink-0 rounded-full"
                        style={{ backgroundColor: barColor }}
                      />
                      <TeamLogoBadge abbrev={abbrev} logoUrl={logo} size="sm" />
                      <span className="truncate">
                        {team.teamCommonName?.default ??
                          team.teamName.default ??
                          abbrev}
                      </span>
                      {team.clinchIndicator && (
                        <Badge
                          variant="outline"
                          className="px-1 py-0 text-[0.625rem] uppercase"
                        >
                          {team.clinchIndicator}
                        </Badge>
                      )}
                      {isFav && (
                        <Star className="size-3 shrink-0 fill-primary text-primary" />
                      )}
                    </Link>
                  </TableCell>
                  <TableCell className="px-2 text-right text-muted-foreground">
                    {team.gamesPlayed}
                  </TableCell>
                  <TableCell className="px-2 text-right text-foreground">
                    {team.wins}
                  </TableCell>
                  <TableCell className="px-2 text-right text-muted-foreground">
                    {team.losses}
                  </TableCell>
                  <TableCell className="px-2 text-right text-muted-foreground">
                    {team.otLosses}
                  </TableCell>
                  <TableCell className="px-2 text-right font-extrabold text-foreground">
                    {team.points}
                  </TableCell>
                  <TableCell className="px-2 text-right font-semibold text-primary tabular-nums">
                    {calculatePointsPace(team.points, team.gamesPlayed) ?? "—"}
                  </TableCell>
                  <TableCell className="px-2 text-right text-muted-foreground">
                    {team.pointPctg.toFixed(3).replace(/^0/, "")}
                  </TableCell>
                  <TableCell className="px-2 text-right text-muted-foreground">
                    {team.regulationWins}
                  </TableCell>
                  <TableCell className="px-2 text-right text-muted-foreground">
                    {team.regulationPlusOtWins}
                  </TableCell>
                  <TableCell className="px-2 text-right text-muted-foreground">
                    {team.goalFor}
                  </TableCell>
                  <TableCell className="px-2 text-right text-muted-foreground">
                    {team.goalAgainst}
                  </TableCell>
                  <TableCell
                    className={cn(
                      "px-2 text-right font-semibold",
                      team.goalDifferential > 0
                        ? "text-success"
                        : team.goalDifferential < 0
                          ? "text-destructive"
                          : "text-muted-foreground"
                    )}
                  >
                    {team.goalDifferential > 0
                      ? `+${team.goalDifferential}`
                      : team.goalDifferential}
                  </TableCell>
                  <TableCell className="px-2 text-right text-muted-foreground">
                    {team.homeWins}-{team.homeLosses}-{team.homeOtLosses}
                  </TableCell>
                  <TableCell className="px-2 text-right text-muted-foreground">
                    {team.roadWins}-{team.roadLosses}-{team.roadOtLosses}
                  </TableCell>
                  <TableCell className="px-2 text-right text-muted-foreground">
                    {team.l10Wins}-{team.l10Losses}-{team.l10OtLosses}
                  </TableCell>
                  <TableCell className="pl-2 pr-4 text-right">
                    <Badge
                      variant={
                        team.streakCode === "W"
                          ? "success"
                          : team.streakCode === "L"
                            ? "live"
                            : "secondary"
                      }
                      className="px-1.5 py-0 text-[0.625rem]"
                    >
                      {streak}
                    </Badge>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>

        {sortKey === "default" && cutlineAfterIndex != null && (
          <div className="mt-1.5 flex items-center gap-2 px-4 text-[0.6875rem] text-muted-foreground">
            <span className="inline-block h-0 w-5 border-t-2 border-dashed border-primary/60" />
            <span>{cutlineLabel}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
