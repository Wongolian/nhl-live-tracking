"use client";

import {
  Calendar,
  Crosshair,
  Gauge,
  MapPin,
  Route,
  TrendingUp,
  Zap,
} from "lucide-react";
import useSWR from "swr";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { MetricsSkeleton } from "@/components/ui/loading-skeletons";
import { StatHeaderTooltip } from "@/components/ui/stat-tooltip";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { teamEdgeDeepKey } from "@/lib/cacheKeys";
import { jsonFetcher } from "@/lib/fetcher";
import { formatPct } from "@/lib/formatters";
import type {
  EdgeTeamDetail,
  NhlScheduleGame,
  NhlStandingsTeam,
  TeamEdgeDeepPayload,
  TeamLeagueAnalytics,
} from "@/lib/nhl";
import {
  calculatePointsPace,
  calculateRemainingScheduleStrength,
} from "@/lib/schedule-strength";
import { getTeamBarColor, type NhlTeam } from "@/lib/teams";
import { setStoredUnitSystem, useUnitSystem } from "@/lib/units";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";
import { TeamAnalyticsPanel } from "./team-analytics-panel";

const LOCATION_LABELS: Record<string, string> = {
  all: "All Locations",
  high: "High Danger",
  mid: "Mid Range",
  long: "Long Range",
};

function formatRank(rank?: number): string | null {
  if (!rank || rank <= 0) return null;
  return `#${rank} NHL`;
}

function overlayCaption(overlay?: {
  player?: {
    firstName?: { default?: string };
    lastName?: { default?: string };
  };
  gameDate?: string;
  awayTeam?: { abbrev?: string };
  homeTeam?: { abbrev?: string };
}): string | null {
  if (!overlay) return null;
  const player = [
    overlay.player?.firstName?.default,
    overlay.player?.lastName?.default,
  ]
    .filter(Boolean)
    .join(" ");
  const matchup =
    overlay.awayTeam?.abbrev && overlay.homeTeam?.abbrev
      ? `${overlay.awayTeam.abbrev} @ ${overlay.homeTeam.abbrev}`
      : "";
  return (
    [player, matchup, overlay.gameDate].filter(Boolean).join(" • ") || null
  );
}

export function TeamEdgePanel({
  team,
  standing,
  scheduleGames,
  allStandings,
}: {
  team: NhlTeam;
  standing: NhlStandingsTeam | null;
  scheduleGames: NhlScheduleGame[];
  allStandings: NhlStandingsTeam[];
}) {
  const isDark = useIsDarkTheme();
  const teamBarColor = getTeamBarColor(team.abbrev, isDark);
  const unit = useUnitSystem();
  const isMetric = unit === "metric";
  const speedUnit = isMetric ? "km/h" : "mph";
  const distUnit = isMetric ? "km" : "mi";

  const { data: edgeDeep, isLoading: edgeDeepLoading, mutate: retryEdge, isValidating } = useSWR<
    TeamEdgeDeepPayload & {
      teamEdge: EdgeTeamDetail | null;
      teamAnalytics: TeamLeagueAnalytics | null;
    }
  >(teamEdgeDeepKey(team.abbrev), jsonFetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 60000,
  });

  const teamEdge = edgeDeep?.teamEdge;
  const teamAnalytics = edgeDeep?.teamAnalytics ?? null;
  if (edgeDeepLoading && !edgeDeep) return <MetricsSkeleton label="Loading club tracking" />;
  const pace = calculatePointsPace(standing?.points, standing?.gamesPlayed);
  const sos = calculateRemainingScheduleStrength(
    team.abbrev,
    scheduleGames,
    allStandings,
  );

  const topSpeed = isMetric
    ? teamEdge?.skatingSpeed?.speedMax?.metric
    : teamEdge?.skatingSpeed?.speedMax?.imperial;
  const topSpeedAvg = isMetric
    ? teamEdge?.skatingSpeed?.speedMax?.leagueAvg?.metric
    : teamEdge?.skatingSpeed?.speedMax?.leagueAvg?.imperial;

  const topShot = isMetric
    ? teamEdge?.shotSpeed?.topShotSpeed?.metric
    : teamEdge?.shotSpeed?.topShotSpeed?.imperial;
  const topShotAvg = isMetric
    ? teamEdge?.shotSpeed?.topShotSpeed?.leagueAvg?.metric
    : teamEdge?.shotSpeed?.topShotSpeed?.leagueAvg?.imperial;

  const totalDist = isMetric
    ? teamEdge?.distanceSkated?.total?.metric
    : teamEdge?.distanceSkated?.total?.imperial;
  const totalDistAvg = isMetric
    ? teamEdge?.distanceSkated?.total?.leagueAvg?.metric
    : teamEdge?.distanceSkated?.total?.leagueAvg?.imperial;

  const zone = teamEdge?.zoneTimeDetails;
  const ozPct = (zone?.offensiveZonePctg ?? 0) * 100;
  const nzPct = (zone?.neutralZonePctg ?? 0) * 100;
  const dzPct = (zone?.defensiveZonePctg ?? 0) * 100;

  return (
    <div className="space-y-5">
      {/* Playoff Pace & Remaining Strength of Schedule */}
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 pb-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="size-4 text-primary" />
              Playoff Pace &amp; Remaining Strength of Schedule
            </CardTitle>
            <CardDescription className="mt-0.5">
              84-game points projection and remaining regular-season schedule
              difficulty
            </CardDescription>
          </div>
          {sos.sosTier && (
            <Badge
              variant={
                sos.sosTier === "Tough"
                  ? "destructive"
                  : sos.sosTier === "Favorable"
                    ? "default"
                    : "secondary"
              }
            >
              {sos.sosTier} Remaining SOS
            </Badge>
          )}
        </CardHeader>

        <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-lg border border-border/70 bg-muted/25 p-3">
            <div className="text-[0.6875rem] font-medium text-muted-foreground">
              84-Game Pace
            </div>
            <div className="mt-1 text-2xl font-extrabold text-primary tabular-nums">
              {pace != null ? `${pace} pts` : "—"}
            </div>
          </div>

          <div className="rounded-lg border border-border/70 bg-muted/25 p-3">
            <div className="text-[0.6875rem] font-medium text-muted-foreground">
              Games Left
            </div>
            <div className="mt-1 text-2xl font-bold text-foreground tabular-nums">
              {sos.remainingGames}
            </div>
          </div>

          <div className="rounded-lg border border-border/70 bg-muted/25 p-3">
            <div className="text-[0.6875rem] font-medium text-muted-foreground">
              Home / Road Left
            </div>
            <div className="mt-1 text-xl font-bold text-foreground tabular-nums">
              {sos.remainingHome}H / {sos.remainingAway}A
            </div>
          </div>

          <div className="rounded-lg border border-border/70 bg-muted/25 p-3">
            <div className="text-[0.6875rem] font-medium text-muted-foreground">
              Opp. Avg Pt%
            </div>
            <div className="mt-1 text-xl font-bold text-foreground tabular-nums">
              {sos.avgOppPointsPct != null
                ? sos.avgOppPointsPct.toFixed(3).replace(/^0/, "")
                : "—"}
            </div>
          </div>

          <div className="rounded-lg border border-border/70 bg-muted/25 p-3">
            <div className="text-[0.6875rem] font-medium text-muted-foreground">
              vs Playoff-Pace
            </div>
            <div className="mt-1 text-xl font-bold text-foreground tabular-nums">
              {sos.gamesVsPlayoffPace} gm
            </div>
          </div>

          <div className="rounded-lg border border-border/70 bg-muted/25 p-3">
            <div className="flex items-center gap-1 text-[0.6875rem] font-medium text-muted-foreground">
              <Calendar className="size-3" />
              Back-to-Backs
            </div>
            <div className="mt-1 text-xl font-bold text-foreground tabular-nums">
              {sos.backToBacks}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* NHL Team EDGE Section */}
      {!teamEdge ? (
        <Card className="p-6 text-center text-sm text-muted-foreground">
          NHL EDGE team tracking data is not available for {team.fullName} right
          now.
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-foreground">
                NHL EDGE Team Tracking
              </h3>
              <p className="text-xs text-muted-foreground">
                League ranks out of 32 NHL clubs vs. league average
              </p>
            </div>
            <div className="inline-flex items-center rounded-lg border border-border bg-muted/50 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setStoredUnitSystem("imperial")}
                className={cn(
                  "cursor-pointer rounded-md px-2.5 py-1 font-medium transition-colors",
                  !isMetric
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Imperial
              </button>
              <button
                type="button"
                onClick={() => setStoredUnitSystem("metric")}
                className={cn(
                  "cursor-pointer rounded-md px-2.5 py-1 font-medium transition-colors",
                  isMetric
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Metric
              </button>
            </div>
          </div>

          {/* 4 Headline Team EDGE Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <Gauge className="size-3.5 text-primary" />
                  Top Skating Speed
                </span>
                {formatRank(teamEdge.skatingSpeed?.speedMax?.rank) && (
                  <Badge
                    variant="secondary"
                    className="text-[0.625rem] tabular-nums"
                  >
                    {formatRank(teamEdge.skatingSpeed?.speedMax?.rank)}
                  </Badge>
                )}
              </div>
              <div className="mt-2 text-2xl font-extrabold text-foreground tabular-nums">
                {topSpeed != null ? `${topSpeed.toFixed(2)} ${speedUnit}` : "—"}
              </div>
              <div className="mt-1 text-[0.6875rem] text-muted-foreground tabular-nums">
                NHL avg:{" "}
                {topSpeedAvg != null
                  ? `${topSpeedAvg.toFixed(2)} ${speedUnit}`
                  : "—"}
              </div>
              {overlayCaption(teamEdge.skatingSpeed?.speedMax?.overlay) && (
                <div className="mt-1.5 truncate text-[0.625rem] text-muted-foreground">
                  {overlayCaption(teamEdge.skatingSpeed?.speedMax?.overlay)}
                </div>
              )}
            </Card>

            <Card className="p-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <Gauge className="size-3.5 text-primary" />
                  {isMetric ? "32+ km/h Bursts" : "20+ mph Bursts"}
                </span>
                {formatRank(teamEdge.skatingSpeed?.burstsOver20?.rank) && (
                  <Badge
                    variant="secondary"
                    className="text-[0.625rem] tabular-nums"
                  >
                    {formatRank(teamEdge.skatingSpeed?.burstsOver20?.rank)}
                  </Badge>
                )}
              </div>
              <div className="mt-2 text-2xl font-extrabold text-foreground tabular-nums">
                {teamEdge.skatingSpeed?.burstsOver20?.value?.toLocaleString() ??
                  "—"}
              </div>
              <div className="mt-1 text-[0.6875rem] text-muted-foreground tabular-nums">
                NHL avg:{" "}
                {teamEdge.skatingSpeed?.burstsOver20?.leagueAvg?.value?.toLocaleString() ??
                  "—"}{" "}
                •{" "}
                {teamEdge.skatingSpeed?.burstsOver22?.value != null
                  ? `${teamEdge.skatingSpeed.burstsOver22.value} over ${isMetric ? "35 km/h" : "22 mph"}`
                  : ""}
              </div>
            </Card>

            <Card className="p-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <Crosshair className="size-3.5 text-primary" />
                  Hardest Shot
                </span>
                {formatRank(teamEdge.shotSpeed?.topShotSpeed?.rank) && (
                  <Badge
                    variant="secondary"
                    className="text-[0.625rem] tabular-nums"
                  >
                    {formatRank(teamEdge.shotSpeed?.topShotSpeed?.rank)}
                  </Badge>
                )}
              </div>
              <div className="mt-2 text-2xl font-extrabold text-foreground tabular-nums">
                {topShot != null ? `${topShot.toFixed(1)} ${speedUnit}` : "—"}
              </div>
              <div className="mt-1 text-[0.6875rem] text-muted-foreground tabular-nums">
                NHL avg:{" "}
                {topShotAvg != null
                  ? `${topShotAvg.toFixed(1)} ${speedUnit}`
                  : "—"}{" "}
                • {teamEdge.shotSpeed?.shotAttemptsOver90?.value ?? 0} over{" "}
                {isMetric ? "145 km/h" : "90 mph"}
              </div>
              {overlayCaption(teamEdge.shotSpeed?.topShotSpeed?.overlay) && (
                <div className="mt-1.5 truncate text-[0.625rem] text-muted-foreground">
                  {overlayCaption(teamEdge.shotSpeed?.topShotSpeed?.overlay)}
                </div>
              )}
            </Card>

            <Card className="p-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <Route className="size-3.5 text-primary" />
                  Total Skating Distance
                </span>
                {formatRank(teamEdge.distanceSkated?.total?.rank) && (
                  <Badge
                    variant="secondary"
                    className="text-[0.625rem] tabular-nums"
                  >
                    {formatRank(teamEdge.distanceSkated?.total?.rank)}
                  </Badge>
                )}
              </div>
              <div className="mt-2 text-2xl font-extrabold text-foreground tabular-nums">
                {totalDist != null
                  ? `${totalDist.toFixed(0)} ${distUnit}`
                  : "—"}
              </div>
              <div className="mt-1 text-[0.6875rem] text-muted-foreground tabular-nums">
                NHL avg:{" "}
                {totalDistAvg != null
                  ? `${totalDistAvg.toFixed(0)} ${distUnit}`
                  : "—"}
              </div>
            </Card>
          </div>

          {/* Zone Time Breakdown + Shot Location Quality */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {zone && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-sm font-bold">
                    <MapPin className="size-4 text-primary" />
                    Zone Time Share
                  </CardTitle>
                  <CardDescription>
                    Percentage of game time spent in each zone vs. NHL average
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex h-4 overflow-hidden rounded-full bg-muted">
                    <div
                      style={{
                        width: `${ozPct}%`,
                        backgroundColor: team.primaryColor,
                      }}
                      title={`Offensive Zone: ${ozPct.toFixed(1)}%`}
                    />
                    <div
                      style={{ width: `${nzPct}%` }}
                      className="bg-muted-foreground/35"
                      title={`Neutral Zone: ${nzPct.toFixed(1)}%`}
                    />
                    <div
                      style={{ width: `${dzPct}%` }}
                      className="bg-muted-foreground/65"
                      title={`Defensive Zone: ${dzPct.toFixed(1)}%`}
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded-lg bg-muted/35 p-2.5">
                      <div className="font-medium text-muted-foreground">
                        <StatHeaderTooltip abbr="OZ%" label="Offensive" />
                      </div>
                      <div className="mt-0.5 text-lg font-extrabold text-foreground tabular-nums">
                        {formatPct(zone.offensiveZonePctg)}
                      </div>
                      <div className="text-[0.625rem] text-muted-foreground tabular-nums">
                        {formatRank(zone.offensiveZoneRank) ?? ""} • Avg{" "}
                        {formatPct(zone.offensiveZoneLeagueAvg)}
                      </div>
                    </div>
                    <div className="rounded-lg bg-muted/35 p-2.5">
                      <div className="font-medium text-muted-foreground">
                        <StatHeaderTooltip abbr="NZ%" label="Neutral" />
                      </div>
                      <div className="mt-0.5 text-lg font-extrabold text-foreground tabular-nums">
                        {formatPct(zone.neutralZonePctg)}
                      </div>
                      <div className="text-[0.625rem] text-muted-foreground tabular-nums">
                        {formatRank(zone.neutralZoneRank) ?? ""} • Avg{" "}
                        {formatPct(zone.neutralZoneLeagueAvg)}
                      </div>
                    </div>
                    <div className="rounded-lg bg-muted/35 p-2.5">
                      <div className="font-medium text-muted-foreground">
                        <StatHeaderTooltip abbr="DZ%" label="Defensive" />
                      </div>
                      <div className="mt-0.5 text-lg font-extrabold text-foreground tabular-nums">
                        {formatPct(zone.defensiveZonePctg)}
                      </div>
                      <div className="text-[0.625rem] text-muted-foreground tabular-nums">
                        {formatRank(zone.defensiveZoneRank) ?? ""} • Avg{" "}
                        {formatPct(zone.defensiveZoneLeagueAvg)}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {teamEdge.sogSummary && teamEdge.sogSummary.length > 0 && (
              <Card className="overflow-hidden">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-bold">
                    Shot Location &amp; Danger Profile
                  </CardTitle>
                  <CardDescription>
                    Shots, goals, and shooting % by NHL EDGE danger zone
                  </CardDescription>
                </CardHeader>
                <CardContent className="px-0 pb-2">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="pl-4">Zone</TableHead>
                        <TableHead className="text-right">
                          <StatHeaderTooltip abbr="SOG" />
                        </TableHead>
                        <TableHead className="text-right">Goals</TableHead>
                        <TableHead className="text-right">
                          <StatHeaderTooltip abbr="S%" label="SH%" />
                        </TableHead>
                        <TableHead className="pr-4 text-right">
                          NHL Avg
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {teamEdge.sogSummary.map((row) => (
                        <TableRow key={row.locationCode}>
                          <TableCell className="pl-4 font-semibold text-foreground">
                            {LOCATION_LABELS[row.locationCode] ??
                              row.locationCode}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {row.shots ?? "—"}{" "}
                            {row.shotsRank ? (
                              <span className="text-[0.625rem] text-muted-foreground">
                                (#{row.shotsRank})
                              </span>
                            ) : null}
                          </TableCell>
                          <TableCell className="text-right font-semibold tabular-nums">
                            {row.goals ?? "—"}
                          </TableCell>
                          <TableCell className="text-right font-bold text-primary tabular-nums">
                            {formatPct(row.shootingPctg)}
                          </TableCell>
                          <TableCell className="pr-4 text-right text-muted-foreground tabular-nums">
                            {formatPct(row.shootingPctgLeagueAvg)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )}
          </div>
        </>
      )}

      {/* Team League Analytics (NHL Stats REST Ranks) */}
      {(!teamAnalytics || !edgeDeep?.speedDetail || !edgeDeep.shotSpeedDetail || !edgeDeep.zoneTimeDetail || !edgeDeep.shotLocationDetail) && (
        <p role="status" className="text-sm text-muted-foreground">
          Some NHL tracking or league reports are unavailable.{" "}
          <button className="text-primary underline" disabled={isValidating} onClick={() => void retryEdge()}>Retry reports</button>
        </p>
      )}
      <TeamAnalyticsPanel analytics={teamAnalytics} teamColor={teamBarColor} />

      {/* Deep Team EDGE Breakdowns */}
      {edgeDeep && (
          <div className="space-y-5">
            {edgeDeep.zoneTimeDetail?.zoneTimeDetails &&
              edgeDeep.zoneTimeDetail.zoneTimeDetails.length > 0 && (
                <Card className="overflow-hidden">
                  <div
                    className="h-1 w-full"
                    style={{ backgroundColor: teamBarColor }}
                  />
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-bold">
                      Zone Time by Strength State
                    </CardTitle>
                    <CardDescription>
                      All situations, Even Strength, Power Play, and Penalty
                      Kill vs NHL avg
                    </CardDescription>
                  </CardHeader>
                  <Separator />
                  <CardContent className="px-0 pb-2">
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-transparent">
                          <TableHead className="pl-4">Strength</TableHead>
                          <TableHead className="text-right">
                            <StatHeaderTooltip abbr="OZ%" />
                          </TableHead>
                          <TableHead className="text-right">NHL OZ%</TableHead>
                          <TableHead className="text-right">
                            <StatHeaderTooltip abbr="NZ%" />
                          </TableHead>
                          <TableHead className="pr-4 text-right">
                            <StatHeaderTooltip abbr="DZ%" />
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {edgeDeep.zoneTimeDetail.zoneTimeDetails.map((z, i) => (
                          <TableRow key={z.strengthCode ?? i}>
                            <TableCell className="pl-4 font-bold uppercase text-foreground">
                              {z.strengthCode ?? "ALL"}
                            </TableCell>
                            <TableCell className="text-right font-bold text-foreground tabular-nums">
                              {formatPct(z.offensiveZonePctg)}
                            </TableCell>
                            <TableCell className="text-right text-muted-foreground tabular-nums">
                              {formatPct(z.offensiveZoneLeagueAvg)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatPct(z.neutralZonePctg)}
                            </TableCell>
                            <TableCell className="pr-4 text-right tabular-nums">
                              {formatPct(z.defensiveZonePctg)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              )}

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {edgeDeep.speedDetail?.topSkatingSpeeds &&
                edgeDeep.speedDetail.topSkatingSpeeds.length > 0 && (
                  <Card className="overflow-hidden">
                    <CardHeader className="pb-2">
                      <div className="flex items-center gap-2">
                        <Zap className="size-4 text-primary" />
                        <CardTitle className="text-sm font-bold">
                          Fastest Team Skating Bursts
                        </CardTitle>
                      </div>
                    </CardHeader>
                    <Separator />
                    <CardContent className="divide-y divide-border/70 p-0">
                      {edgeDeep.speedDetail.topSkatingSpeeds
                        .slice(0, 6)
                        .map((entry, idx) => {
                          const val = isMetric
                            ? entry.skatingSpeed?.metric
                            : entry.skatingSpeed?.imperial;
                          const playerName = [
                            entry.player?.firstName?.default,
                            entry.player?.lastName?.default,
                          ]
                            .filter(Boolean)
                            .join(" ");
                          return (
                            <div
                              key={`${entry.gameDate ?? idx}-${idx}`}
                              className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="truncate font-semibold text-foreground">
                                  {playerName || team.abbrev}
                                </div>
                                <div className="text-[0.6875rem] text-muted-foreground">
                                  {entry.gameDate ?? ""}
                                  {entry.awayTeam?.abbrev &&
                                  entry.homeTeam?.abbrev
                                    ? ` • ${entry.awayTeam.abbrev} @ ${entry.homeTeam.abbrev}`
                                    : ""}
                                </div>
                              </div>
                              <Badge
                                variant="secondary"
                                className="font-bold tabular-nums"
                              >
                                {val != null
                                  ? `${val.toFixed(2)} ${speedUnit}`
                                  : "—"}
                              </Badge>
                            </div>
                          );
                        })}
                    </CardContent>
                  </Card>
                )}

              {edgeDeep.shotSpeedDetail?.hardestShots &&
                edgeDeep.shotSpeedDetail.hardestShots.length > 0 && (
                  <Card className="overflow-hidden">
                    <CardHeader className="pb-2">
                      <div className="flex items-center gap-2">
                        <Crosshair className="size-4 text-primary" />
                        <CardTitle className="text-sm font-bold">
                          Hardest Team Shot Attempts
                        </CardTitle>
                      </div>
                    </CardHeader>
                    <Separator />
                    <CardContent className="divide-y divide-border/70 p-0">
                      {edgeDeep.shotSpeedDetail.hardestShots
                        .slice(0, 6)
                        .map((entry, idx) => {
                          const val = isMetric
                            ? entry.shotSpeed?.metric
                            : entry.shotSpeed?.imperial;
                          const playerName = [
                            entry.player?.firstName?.default,
                            entry.player?.lastName?.default,
                          ]
                            .filter(Boolean)
                            .join(" ");
                          return (
                            <div
                              key={`${entry.gameDate ?? idx}-${idx}`}
                              className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="truncate font-semibold text-foreground">
                                  {playerName || team.abbrev}
                                </div>
                                <div className="text-[0.6875rem] text-muted-foreground">
                                  {entry.gameDate ?? ""}
                                  {entry.awayTeam?.abbrev &&
                                  entry.homeTeam?.abbrev
                                    ? ` • ${entry.awayTeam.abbrev} @ ${entry.homeTeam.abbrev}`
                                    : ""}
                                </div>
                              </div>
                              <Badge
                                variant="secondary"
                                className="font-bold tabular-nums"
                              >
                                {val != null
                                  ? `${val.toFixed(2)} ${speedUnit}`
                                  : "—"}
                              </Badge>
                            </div>
                          );
                        })}
                    </CardContent>
                  </Card>
                )}
            </div>
          </div>
      )}
    </div>
  );
}
