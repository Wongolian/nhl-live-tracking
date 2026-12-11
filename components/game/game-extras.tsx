"use client";

import Image from "next/image";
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
import { PERIOD_NAMES } from "@/lib/gameStatus";
import type {
  NhlLandingResponse,
  NhlLinescorePeriod,
  NhlTeamSummary,
  NhlThreeStar,
} from "@/lib/nhl";
import { getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";

function periodColLabel(period: NhlLinescorePeriod, idx: number): string {
  const type = period.periodDescriptor?.periodType;
  if (type === "SO") return "SO";
  if (type === "OT") return "OT";
  const num = period.periodDescriptor?.number ?? idx + 1;
  return PERIOD_NAMES[num] ?? `P${num}`;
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

  const awayLogo =
    getTeamLogoUrl(awayTeam?.abbrev, isDark ? "dark" : "light") ||
    awayTeam?.logo;
  const homeLogo =
    getTeamLogoUrl(homeTeam?.abbrev, isDark ? "dark" : "light") ||
    homeTeam?.logo;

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
                logo: awayLogo,
                total: awayTotal,
                key: "away" as const,
              },
              {
                team: homeTeam,
                logo: homeLogo,
                total: homeTotal,
                key: "home" as const,
              },
            ].map(({ team, logo, total, key }) => (
              <TableRow key={key}>
                <TableCell className="pl-4">
                  <Link
                    href={team?.abbrev ? `/teams/${team.abbrev}` : "/teams"}
                    className="inline-flex items-center gap-2 font-semibold text-foreground hover:text-primary"
                  >
                    {logo && (
                      <Image
                        src={logo}
                        alt=""
                        width={18}
                        height={18}
                        unoptimized
                        className="size-4.5 object-contain"
                      />
                    )}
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

          return (
            <Link
              key={star.playerId}
              href={`/player/${star.playerId}`}
              className="group flex items-center gap-3 rounded-xl border border-border bg-muted/35 p-3 transition-colors hover:border-primary/40 hover:bg-accent/55"
            >
              <Avatar className="size-11 shrink-0">
                <AvatarImage
                  src={star.headshot}
                  alt={name}
                  className="object-cover"
                />
                <AvatarFallback>{star.teamAbbrev}</AvatarFallback>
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
                  <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                    {star.teamAbbrev}
                  </Badge>
                </div>
                <div className="mt-0.5 truncate text-xs font-bold text-foreground group-hover:text-primary">
                  {name}
                </div>
                <div className="text-[11px] tabular-nums text-muted-foreground">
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
