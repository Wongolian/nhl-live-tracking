"use client";

import Link from "next/link";
import { Star } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import { formatGaa, formatSavePct } from "@/lib/formatters";
import { formatPeriodLabel } from "@/lib/gameStatus";
import type {
  NhlLandingResponse,
  NhlLinescorePeriod,
  NhlTeamSummary,
  NhlThreeStar,
} from "@/lib/nhl";
import { getDistinctTeamBarColors, getTeamBarColor } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";

function periodColLabel(period: NhlLinescorePeriod, idx: number): string {
  return formatPeriodLabel(period.periodDescriptor, idx + 1, "short");
}

export function PeriodLinescoreCard({
  landing,
  awayTeam,
  homeTeam,
}: {
  landing: NhlLandingResponse | null;
  awayTeam?: NhlTeamSummary | null;
  homeTeam?: NhlTeamSummary | null;
}) {
  const isDark = useIsDarkTheme();
  const byPeriod = landing?.summary?.linescore?.byPeriod ?? [];
  if (byPeriod.length === 0) return null;

  const [awayColor, homeColor] = getDistinctTeamBarColors(
    awayTeam?.abbrev,
    homeTeam?.abbrev,
    isDark
  );

  const awayTotal =
    landing?.summary?.linescore?.totals?.away ?? awayTeam?.score ?? 0;
  const homeTotal =
    landing?.summary?.linescore?.totals?.home ?? homeTeam?.score ?? 0;

  return (
    <Card className="overflow-hidden">
      <CardHeader className="px-4 pt-3.5 pb-2">
        <CardTitle className="text-xs font-semibold">Linescore</CardTitle>
      </CardHeader>
      <CardContent className="px-0 pt-0 pb-2">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-4">Team</TableHead>
              {byPeriod.map((p, idx) => (
                <TableHead key={idx} className="text-center">
                  {periodColLabel(p, idx)}
                </TableHead>
              ))}
              <TableHead className="pr-4 text-right font-bold text-foreground">
                T
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {[
              {
                team: awayTeam,
                color: awayColor,
                total: awayTotal,
                key: "away" as const,
              },
              {
                team: homeTeam,
                color: homeColor,
                total: homeTotal,
                key: "home" as const,
              },
            ].map(({ team, color, total, key }) => (
              <TableRow key={key}>
                <TableCell className="pl-4">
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
                {byPeriod.map((p, idx) => (
                  <TableCell
                    key={idx}
                    className="text-center text-muted-foreground"
                  >
                    {p[key] ?? 0}
                  </TableCell>
                ))}
                <TableCell className="pr-4 text-right text-sm font-bold text-foreground">
                  {total}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

export function ThreeStarsCard({ stars }: { stars?: NhlThreeStar[] }) {
  const isDark = useIsDarkTheme();
  if (!stars || stars.length === 0) return null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle>Three stars of the game</CardTitle>
      </CardHeader>
      <Separator />
      <CardContent className="grid grid-cols-1 gap-3 pt-3.5 sm:grid-cols-3">
        {stars.map((star) => {
          const name =
            typeof star.name === "string"
              ? star.name
              : star.name?.default ?? "Player";
          const isGoalie = star.position === "G";
          const statLine = isGoalie
            ? `${formatSavePct(star.savePctg)} SV% • ${formatGaa(star.goalsAgainstAverage)} GAA`
            : `${star.goals ?? 0}G, ${star.assists ?? 0}A (${star.points ?? 0} PTS)`;
          const starColor = getTeamBarColor(star.teamAbbrev, isDark);

          return (
            <Link
              key={star.playerId}
              href={`/player/${star.playerId}`}
              className="group flex items-center gap-3.5 rounded-xl border border-border bg-muted/35 p-3.5 transition-colors hover:border-primary/40 hover:bg-accent/55"
            >
              <Avatar
                className="size-14 shrink-0 border-2"
                style={{
                  borderColor: `${starColor}77`,
                  backgroundColor: `${starColor}1a`,
                }}
              >
                <AvatarImage
                  src={star.headshot}
                  alt={name}
                  className="object-cover"
                />
                <AvatarFallback className="text-xs font-bold">
                  {star.teamAbbrev}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="inline-flex items-center text-amber-500">
                    {Array.from({ length: Math.min(star.star, 3) }).map(
                      (_, idx) => (
                        <Star key={idx} className="size-3 fill-current" />
                      )
                    )}
                  </span>
                  <Badge variant="secondary" className="px-1.5 py-0 text-[0.625rem]">
                    {star.teamAbbrev}
                  </Badge>
                </div>
                <div className="mt-0.5 truncate text-sm font-bold text-foreground group-hover:text-primary">
                  {name}
                </div>
                <div className="text-[0.6875rem] tabular-nums text-muted-foreground">
                  {statLine}
                </div>
              </div>
            </Link>
          );
        })}
      </CardContent>
    </Card>
  );
}
