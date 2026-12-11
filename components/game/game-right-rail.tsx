"use client";

import Image from "next/image";
import Link from "next/link";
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
import { getTeamBarColor, getTeamLogoUrl } from "@/lib/teams";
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
  const awayColor = getTeamBarColor(awayTeam?.abbrev, isDark);
  const homeColor = getTeamBarColor(homeTeam?.abbrev, isDark);
  const awayLogo =
    getTeamLogoUrl(awayTeam?.abbrev, isDark ? "dark" : "light") ||
    awayTeam?.logo;
  const homeLogo =
    getTeamLogoUrl(homeTeam?.abbrev, isDark ? "dark" : "light") ||
    homeTeam?.logo;

  const rows = buildGameStatRows(
    teamGameStats,
    awayTeam,
    homeTeam,
    awayStats,
    homeStats
  );
  if (rows.length === 0) return null;

  return (
    <Card>
      <CardHeader className="pb-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {awayLogo && (
              <Image
                src={awayLogo}
                alt={awayTeam?.abbrev ?? "Away"}
                width={22}
                height={22}
                unoptimized
                className="size-5.5 object-contain"
              />
            )}
            <span className="text-xs font-bold text-foreground">
              {awayTeam?.abbrev}
            </span>
          </div>

          <CardTitle className="text-sm font-bold">Game Stats</CardTitle>

          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-foreground">
              {homeTeam?.abbrev}
            </span>
            {homeLogo && (
              <Image
                src={homeLogo}
                alt={homeTeam?.abbrev ?? "Home"}
                width={22}
                height={22}
                unoptimized
                className="size-5.5 object-contain"
              />
            )}
          </div>
        </div>
      </CardHeader>

      <Separator />

      <CardContent className="space-y-3.5 pt-3.5">
        {rows.map((row) => {
          const total = row.awayNum + row.homeNum;
          const awayPct = total > 0 ? Math.round((row.awayNum / total) * 100) : 50;
          const homePct = 100 - awayPct;

          return (
            <div key={row.label} className="space-y-1">
              <div className="grid grid-cols-[1fr_auto_1fr] items-baseline gap-2">
                <span
                  className={cn(
                    "text-sm tabular-nums",
                    row.awayNum >= row.homeNum
                      ? "font-extrabold text-foreground"
                      : "font-semibold text-muted-foreground"
                  )}
                >
                  {row.awayDisplay}
                </span>
                <span className="text-center text-[11px] font-medium text-muted-foreground">
                  {row.label}
                </span>
                <span
                  className={cn(
                    "text-right text-sm tabular-nums",
                    row.homeNum >= row.awayNum
                      ? "font-extrabold text-foreground"
                      : "font-semibold text-muted-foreground"
                  )}
                >
                  {row.homeDisplay}
                </span>
              </div>

              {/* Dual-color NHL split bar */}
              <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${total > 0 ? awayPct : 0}%`,
                    backgroundColor: awayColor,
                  }}
                />
                <div className="w-0.5 shrink-0 bg-card" />
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${total > 0 ? homePct : 0}%`,
                    backgroundColor: homeColor,
                  }}
                />
              </div>

              {(row.awaySub || row.homeSub) && (
                <div className="flex items-center justify-between text-[10px] font-medium tabular-nums text-muted-foreground">
                  <span>{row.awaySub ?? ""}</span>
                  <span>{row.homeSub ?? ""}</span>
                </div>
              )}
            </div>
          );
        })}
      </CardContent>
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
}: {
  landing: NhlLandingResponse | null;
  rightRail: NhlRightRailResponse | null;
  awayTeam?: NhlTeamSummary | null;
  homeTeam?: NhlTeamSummary | null;
  awayStats?: NhlTeamBoxscoreStats;
  homeStats?: NhlTeamBoxscoreStats;
  isUpcoming: boolean;
}) {
  const isDark = useIsDarkTheme();
  const awayLogo =
    getTeamLogoUrl(awayTeam?.abbrev, isDark ? "dark" : "light") ||
    awayTeam?.logo;
  const homeLogo =
    getTeamLogoUrl(homeTeam?.abbrev, isDark ? "dark" : "light") ||
    homeTeam?.logo;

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
    <aside className="space-y-4 lg:sticky lg:top-[146px]">
      {/* 1. Linescore */}
      {!isUpcoming && linescorePeriods.length > 0 && (
        <Card className="overflow-hidden">
          <CardHeader className="px-4 pt-3.5 pb-2">
            <CardTitle className="text-sm font-bold">Linescore</CardTitle>
          </CardHeader>
          <CardContent className="px-0 pt-0 pb-2">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-4">Team</TableHead>
                  {linescorePeriods.map((p, idx) => (
                    <TableHead key={idx} className="text-center">
                      {periodLabel(p, idx)}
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
                    total: awayTotalGoals,
                    side: "away" as const,
                  },
                  {
                    team: homeTeam,
                    logo: homeLogo,
                    total: homeTotalGoals,
                    side: "home" as const,
                  },
                ].map(({ team, logo, total, side }) => (
                  <TableRow key={side}>
                    <TableCell className="pl-4">
                      <Link
                        href={team?.abbrev ? `/teams/${team.abbrev}` : "/teams"}
                        className="inline-flex items-center gap-2 font-bold text-foreground hover:text-primary"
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
                    {linescorePeriods.map((p, idx) => (
                      <TableCell
                        key={idx}
                        className="text-center text-muted-foreground"
                      >
                        {p[side] ?? "—"}
                      </TableCell>
                    ))}
                    <TableCell className="pr-4 text-right text-sm font-extrabold text-foreground">
                      {total}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* 2. Shots On Goal by Period (NHL.com style) */}
      {!isUpcoming && shotsByPeriod.length > 0 && (
        <Card className="overflow-hidden">
          <CardHeader className="px-4 pt-3.5 pb-2">
            <CardTitle className="text-sm font-bold">Shots On Goal</CardTitle>
          </CardHeader>
          <CardContent className="px-0 pt-0 pb-2">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-4">Period</TableHead>
                  <TableHead className="text-center font-bold text-foreground">
                    {awayTeam?.abbrev}
                  </TableHead>
                  <TableHead className="pr-4 text-center font-bold text-foreground">
                    {homeTeam?.abbrev}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shotsByPeriod.map((p, idx) => (
                  <TableRow key={idx}>
                    <TableCell className="pl-4 font-semibold text-muted-foreground">
                      {periodLabel(p, idx)}
                    </TableCell>
                    <TableCell className="text-center text-foreground">
                      {p.away ?? "—"}
                    </TableCell>
                    <TableCell className="pr-4 text-center text-foreground">
                      {p.home ?? "—"}
                    </TableCell>
                  </TableRow>
                ))}
                <TableRow className="bg-muted/40 font-bold hover:bg-muted/40">
                  <TableCell className="pl-4 text-foreground">Total</TableCell>
                  <TableCell className="text-center text-foreground">
                    {totalAwayShots}
                  </TableCell>
                  <TableCell className="pr-4 text-center text-foreground">
                    {totalHomeShots}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* 3. Full Game Stats Comparison (SOG, FO%, PP%, PIM, Hits, Blocks, GV, TK) */}
      {!isUpcoming && (
        <GameStatsBarCard
          teamGameStats={rightRail?.teamGameStats}
          awayTeam={awayTeam}
          homeTeam={homeTeam}
          awayStats={awayStats}
          homeStats={homeStats}
        />
      )}

      {/* Upcoming Team Averages */}
      {isUpcoming && (awayTotals || homeTotals) && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold">Team Averages</CardTitle>
          </CardHeader>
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

      {/* 4. Season Series */}
      {seriesGames.length > 0 && (
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-2 pb-3">
            <CardTitle className="text-sm font-bold">Season Series</CardTitle>
            {seriesSummaryLabel && (
              <span className="text-xs font-semibold text-muted-foreground">
                {seriesSummaryLabel}
              </span>
            )}
          </CardHeader>
          <Separator />
          <CardContent className="grid grid-cols-2 gap-2 pt-3.5 text-xs">
            {seriesGames.map((g, idx) => {
              const finished = isGameFinished(g);
              const live = isGameLive(g);
              const hasScore =
                g.awayTeam?.score != null && g.homeTeam?.score != null;
              const aLogo = g.awayTeam?.abbrev
                ? getTeamLogoUrl(g.awayTeam.abbrev, isDark ? "dark" : "light")
                : null;
              const hLogo = g.homeTeam?.abbrev
                ? getTeamLogoUrl(g.homeTeam.abbrev, isDark ? "dark" : "light")
                : null;

              const inner = (
                <div className="space-y-1.5 rounded-xl border border-border bg-muted/30 p-2.5 transition-colors hover:border-primary/40 hover:bg-accent/55">
                  <div className="flex items-center justify-between font-semibold text-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      {aLogo && (
                        <Image
                          src={aLogo}
                          alt=""
                          width={14}
                          height={14}
                          unoptimized
                          className="size-3.5 object-contain"
                        />
                      )}
                      {g.awayTeam?.abbrev}
                    </span>
                    {hasScore && (
                      <span className="tabular-nums">{g.awayTeam?.score}</span>
                    )}
                  </div>
                  <div className="flex items-center justify-between font-semibold text-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      {hLogo && (
                        <Image
                          src={hLogo}
                          alt=""
                          width={14}
                          height={14}
                          unoptimized
                          className="size-3.5 object-contain"
                        />
                      )}
                      {g.homeTeam?.abbrev}
                    </span>
                    {hasScore && (
                      <span className="tabular-nums">{g.homeTeam?.score}</span>
                    )}
                  </div>
                  <div className="flex items-center justify-between pt-0.5 text-[10px] tabular-nums text-muted-foreground">
                    {live ? (
                      <Badge
                        variant="success-solid"
                        className="px-1 py-0 text-[9px]"
                      >
                        LIVE
                      </Badge>
                    ) : finished ? (
                      <span className="font-semibold">
                        {getFinalPeriodLabel(g)}
                      </span>
                    ) : (
                      <span>Scheduled</span>
                    )}
                    <span>{g.gameDate?.slice(5)}</span>
                  </div>
                </div>
              );

              return g.id ? (
                <Link key={g.id} href={`/game/${g.id}`}>
                  {inner}
                </Link>
              ) : (
                <div key={g.gameDate ?? idx}>{inner}</div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* 5. Game Info (Venue, Networks, Coaches, Officials) */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-bold">Game Info</CardTitle>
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
