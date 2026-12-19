"use client";

import {
  Activity,
  Crosshair,
  Gauge,
  Route,
  ShieldCheck,
  Zap,
} from "lucide-react";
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
import { playerEdgeDeepKey } from "@/lib/cacheKeys";
import { jsonFetcher } from "@/lib/fetcher";
import { formatGaa, formatPct, formatSavePct } from "@/lib/formatters";
import type {
  EdgeGoalieDetail,
  EdgeSkaterDetail,
  GoalieEdgeDeepPayload,
  SkaterEdgeDeepPayload,
} from "@/lib/nhl";
import { setStoredUnitSystem, useUnitSystem } from "@/lib/units";
import { cn } from "@/lib/utils";

function percentileNum(p?: number | null): number | null {
  if (p == null || Number.isNaN(p)) return null;
  return Math.min(100, Math.max(0, Math.round(p * 100)));
}

function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

function PercentileBar({ percentile }: { percentile?: number | null }) {
  const pct = percentileNum(percentile);
  if (pct == null) return null;

  const isElite = pct >= 90;
  const isStrong = pct >= 70 && pct < 90;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[0.6875rem] tabular-nums">
        <span className="text-muted-foreground">NHL Percentile</span>
        <span
          className={cn(
            "font-bold",
            isElite
              ? "text-success"
              : isStrong
                ? "text-primary"
                : "text-foreground",
          )}
        >
          {ordinal(pct)}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={cn(
            "h-full rounded-full transition-colors duration-300",
            isElite
              ? "bg-success"
              : isStrong
                ? "bg-primary"
                : "bg-muted-foreground/60",
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function EdgeMetricCard({
  icon,
  label,
  value,
  subValue,
  leagueAvg,
  percentile,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  subValue?: string;
  leagueAvg?: string;
  percentile?: number | null;
}) {
  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            {label}
          </span>
          <span className="text-muted-foreground">{icon}</span>
        </div>

        <div>
          <div className="text-2xl font-extrabold tabular-nums tracking-tight text-foreground">
            {value}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[0.6875rem] tabular-nums text-muted-foreground">
            {subValue && <span>{subValue}</span>}
            {leagueAvg && <span>NHL Avg: {leagueAvg}</span>}
          </div>
        </div>

        <PercentileBar percentile={percentile} />
      </CardContent>
    </Card>
  );
}

const LOCATION_LABELS: Record<string, string> = {
  all: "All locations",
  high: "High-danger",
  mid: "Mid-range",
  long: "Long-range",
};

const LOCATION_ORDER = ["high", "mid", "long", "all"];

export function PlayerEdgePanel({
  playerId,
  isGoalie,
}: {
  playerId: number;
  isGoalie: boolean;
}) {
  const unit = useUnitSystem();
  const isMetric = unit === "metric";
  const speedUnit = isMetric ? "km/h" : "mph";

  const { data: deepResp, isLoading: deepLoading, error: deepError, mutate: retryEdge } = useSWR<{
    position: "skater" | "goalie";
    goalieEdge?: EdgeGoalieDetail | null;
    skaterEdge?: EdgeSkaterDetail | null;
    data: SkaterEdgeDeepPayload | GoalieEdgeDeepPayload | null;
  }>(
    playerId
      ? playerEdgeDeepKey(playerId, isGoalie ? "goalie" : "skater")
      : null,
    jsonFetcher,
    { revalidateOnFocus: false, dedupingInterval: 60000 },
  );
  const { goalieEdge, skaterEdge } = deepResp ?? {};
  if (deepError && !deepResp) return <p role="status">NHL tracking unavailable. <button className="text-primary underline" onClick={() => void retryEdge()}>Retry tracking</button></p>;
  if (deepLoading && !deepResp) return <MetricsSkeleton label="Loading player tracking" />;
  if (isGoalie) {
    if (
      !goalieEdge ||
      (!goalieEdge.stats && !goalieEdge.shotLocationSummary?.length)
    ) {
      return (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            NHL EDGE tracking data isn&apos;t available for this goaltender this
            season.
          </CardContent>
        </Card>
      );
    }

    const st = goalieEdge.stats;
    const locations = [...(goalieEdge.shotLocationSummary ?? [])].sort(
      (a, b) =>
        LOCATION_ORDER.indexOf(a.locationCode) -
        LOCATION_ORDER.indexOf(b.locationCode),
    );

    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {st?.gamesAbove900 && (
            <EdgeMetricCard
              icon={<ShieldCheck className="size-4" />}
              label="Games above .900 SV%"
              value={formatPct(st.gamesAbove900.value)}
              leagueAvg={formatPct(st.gamesAbove900.leagueAvg)}
              percentile={st.gamesAbove900.percentile}
            />
          )}
          {st?.goalsAgainstAvg && (
            <EdgeMetricCard
              icon={<Gauge className="size-4" />}
              label="Goals against average"
              value={formatGaa(st.goalsAgainstAvg.value)}
              leagueAvg={formatGaa(st.goalsAgainstAvg.leagueAvg)}
              percentile={st.goalsAgainstAvg.percentile}
            />
          )}
          {st?.goalDifferentialPer60 && (
            <EdgeMetricCard
              icon={<Activity className="size-4" />}
              label="Goal differential / 60"
              value={
                st.goalDifferentialPer60.value != null
                  ? `${st.goalDifferentialPer60.value > 0 ? "+" : ""}${st.goalDifferentialPer60.value.toFixed(2)}`
                  : "—"
              }
              leagueAvg={
                st.goalDifferentialPer60.leagueAvg != null
                  ? st.goalDifferentialPer60.leagueAvg.toFixed(2)
                  : undefined
              }
              percentile={st.goalDifferentialPer60.percentile}
            />
          )}
          {st?.goalSupportAvg && (
            <EdgeMetricCard
              icon={<Crosshair className="size-4" />}
              label="Goal support average"
              value={formatGaa(st.goalSupportAvg.value)}
              leagueAvg={formatGaa(st.goalSupportAvg.leagueAvg)}
              percentile={st.goalSupportAvg.percentile}
            />
          )}
          {st?.pointPctg && (
            <EdgeMetricCard
              icon={<ShieldCheck className="size-4" />}
              label="Point percentage"
              value={formatPct(st.pointPctg.value)}
              leagueAvg={formatPct(st.pointPctg.leagueAvg)}
              percentile={st.pointPctg.percentile}
            />
          )}
        </div>

        {locations.length > 0 && (
          <Card className="overflow-hidden">
            <CardHeader className="px-4 pt-4 pb-3">
              <CardTitle>Save % by shot danger zone</CardTitle>
              <CardDescription>
                NHL EDGE puck-tracking shot location breakdown vs league average
              </CardDescription>
            </CardHeader>
            <Separator />
            <CardContent className="px-0 pt-0 pb-1">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-4">Zone</TableHead>
                    <TableHead className="text-right">Saves</TableHead>
                    <TableHead className="text-right">GA</TableHead>
                    <TableHead className="text-right font-bold text-foreground">
                      <StatHeaderTooltip abbr="SV%" />
                    </TableHead>
                    <TableHead className="text-right">NHL Avg</TableHead>
                    <TableHead className="pr-4 text-right">
                      Percentile
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {locations.map((loc) => {
                    const pct = percentileNum(loc.savePctgPercentile);
                    return (
                      <TableRow key={loc.locationCode}>
                        <TableCell className="pl-4 font-semibold text-foreground">
                          {LOCATION_LABELS[loc.locationCode] ??
                            loc.locationCode}
                        </TableCell>
                        <TableCell className="text-right text-foreground">
                          {loc.saves ?? 0}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          {loc.goalsAgainst ?? 0}
                        </TableCell>
                        <TableCell className="text-right font-bold text-foreground">
                          {formatSavePct(loc.savePctg)}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          {formatSavePct(loc.savePctgLeagueAvg)}
                        </TableCell>
                        <TableCell className="pr-4 text-right">
                          {pct != null ? (
                            <Badge
                              variant={pct >= 85 ? "success" : "secondary"}
                              className="tabular-nums"
                            >
                              {ordinal(pct)}
                            </Badge>
                          ) : (
                            "—"
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* Goalie Deep EDGE Breakdown */}
        {deepResp?.position === "goalie" && deepResp.data && (
          <GoalieDeepEdgeSection
            deep={deepResp.data as GoalieEdgeDeepPayload}
          />
        )}
      </div>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* Skater EDGE Tracking                                                   */
  /* ---------------------------------------------------------------------- */
  if (
    !skaterEdge ||
    (!skaterEdge.skatingSpeed &&
      !skaterEdge.topShotSpeed &&
      !skaterEdge.zoneTimeDetails)
  ) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          NHL EDGE player-tracking data isn&apos;t available for this skater
          this season.
        </CardContent>
      </Card>
    );
  }

  const speedMax = skaterEdge.skatingSpeed?.speedMax;
  const bursts = skaterEdge.skatingSpeed?.burstsOver20;
  const distance = skaterEdge.totalDistanceSkated;
  const shotSpeed = skaterEdge.topShotSpeed;
  const zone = skaterEdge.zoneTimeDetails;
  const locations = [...(skaterEdge.sogSummary ?? [])].sort(
    (a, b) =>
      LOCATION_ORDER.indexOf(a.locationCode) -
      LOCATION_ORDER.indexOf(b.locationCode),
  );

  return (
    <div className="space-y-5">
      {/* Unit system toggle (auto-detected from locale, persisted on change) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">
          NHL EDGE player-tracking percentiles &amp; averages
        </span>
        <div
          role="group"
          aria-label="Measurement units"
          className="inline-flex items-center gap-1 rounded-lg border border-border bg-card p-0.5"
        >
          <Button
            type="button"
            size="xs"
            variant={!isMetric ? "default" : "ghost"}
            onClick={() => setStoredUnitSystem("imperial")}
          >
            Imperial (mph / mi)
          </Button>
          <Button
            type="button"
            size="xs"
            variant={isMetric ? "default" : "ghost"}
            onClick={() => setStoredUnitSystem("metric")}
          >
            Metric (km/h / km)
          </Button>
        </div>
      </div>

      {/* Top 4 Skating & Shot Speed Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {(isMetric ? speedMax?.metric : speedMax?.imperial) != null && (
          <EdgeMetricCard
            icon={<Gauge className="size-4" />}
            label="Top skating speed"
            value={
              isMetric
                ? `${speedMax!.metric!.toFixed(1)} km/h`
                : `${speedMax!.imperial!.toFixed(2)} mph`
            }
            leagueAvg={
              isMetric
                ? speedMax?.leagueAvg?.metric != null
                  ? `${speedMax.leagueAvg.metric.toFixed(1)} km/h`
                  : undefined
                : speedMax?.leagueAvg?.imperial != null
                  ? `${speedMax.leagueAvg.imperial.toFixed(2)} mph`
                  : undefined
            }
            percentile={speedMax?.percentile}
          />
        )}

        {bursts?.value != null && (
          <EdgeMetricCard
            icon={<Activity className="size-4" />}
            label={isMetric ? "32+ km/h speed bursts" : "20+ mph speed bursts"}
            value={String(bursts.value)}
            leagueAvg={
              bursts.leagueAvg?.value != null
                ? String(Math.round(bursts.leagueAvg.value))
                : undefined
            }
            percentile={bursts.percentile}
          />
        )}

        {(isMetric ? distance?.metric : distance?.imperial) != null && (
          <EdgeMetricCard
            icon={<Route className="size-4" />}
            label="Total skating distance"
            value={
              isMetric
                ? `${distance!.metric!.toFixed(1)} km`
                : `${distance!.imperial!.toFixed(1)} mi`
            }
            leagueAvg={
              isMetric
                ? distance?.leagueAvg?.metric != null
                  ? `${distance.leagueAvg.metric.toFixed(1)} km`
                  : undefined
                : distance?.leagueAvg?.imperial != null
                  ? `${distance.leagueAvg.imperial.toFixed(1)} mi`
                  : undefined
            }
            percentile={distance?.percentile}
          />
        )}

        {(isMetric ? shotSpeed?.metric : shotSpeed?.imperial) != null && (
          <EdgeMetricCard
            icon={<Crosshair className="size-4" />}
            label="Top shot speed"
            value={
              isMetric
                ? `${shotSpeed!.metric!.toFixed(1)} km/h`
                : `${shotSpeed!.imperial!.toFixed(2)} mph`
            }
            leagueAvg={
              isMetric
                ? shotSpeed?.leagueAvg?.metric != null
                  ? `${shotSpeed.leagueAvg.metric.toFixed(1)} km/h`
                  : undefined
                : shotSpeed?.leagueAvg?.imperial != null
                  ? `${shotSpeed.leagueAvg.imperial.toFixed(2)} mph`
                  : undefined
            }
            percentile={shotSpeed?.percentile}
          />
        )}
      </div>

      {/* Zone Time Distribution */}
      {zone && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Zone time breakdown (NHL EDGE)</CardTitle>
            <CardDescription>
              Percentage of ice time spent in Offensive, Neutral, and Defensive
              zones vs NHL average
            </CardDescription>
          </CardHeader>
          <Separator />
          <CardContent className="grid grid-cols-1 gap-4 pt-4 sm:grid-cols-3">
            {[
              {
                label: "Offensive zone",
                val: zone.offensiveZonePctg,
                avg: zone.offensiveZoneLeagueAvg,
                pct: zone.offensiveZonePercentile,
              },
              {
                label: "Neutral zone",
                val: zone.neutralZonePctg,
                avg: zone.neutralZoneLeagueAvg,
                pct: zone.neutralZonePercentile,
              },
              {
                label: "Defensive zone",
                val: zone.defensiveZonePctg,
                avg: zone.defensiveZoneLeagueAvg,
                pct: zone.defensiveZonePercentile,
              },
            ].map((item) => (
              <div
                key={item.label}
                className="space-y-2 rounded-xl border border-border bg-muted/30 p-3.5"
              >
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-medium text-muted-foreground">
                    {item.label}
                  </span>
                  <span className="text-lg font-extrabold tabular-nums text-foreground">
                    {formatPct(item.val)}
                  </span>
                </div>
                <div className="text-[0.6875rem] tabular-nums text-muted-foreground">
                  NHL Avg: {formatPct(item.avg)}
                </div>
                <PercentileBar percentile={item.pct} />
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Shot Location Breakdown */}
      {locations.length > 0 && (
        <Card className="overflow-hidden">
          <CardHeader className="px-4 pt-4 pb-3">
            <CardTitle>Shot location efficiency</CardTitle>
            <CardDescription>
              High-danger, mid-range, and long-range shots, goals, and shooting
              % vs NHL average
            </CardDescription>
          </CardHeader>
          <Separator />
          <CardContent className="px-0 pt-0 pb-1">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-4">Zone</TableHead>
                  <TableHead className="text-right">
                    <StatHeaderTooltip abbr="SOG" />
                  </TableHead>
                  <TableHead className="text-right">Avg SOG</TableHead>
                  <TableHead className="text-right">Goals</TableHead>
                  <TableHead className="text-right font-bold text-foreground">
                    <StatHeaderTooltip abbr="S%" label="SH%" />
                  </TableHead>
                  <TableHead className="text-right">NHL Avg SH%</TableHead>
                  <TableHead className="pr-4 text-right">Goals %ile</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {locations.map((loc) => {
                  const gPct = percentileNum(loc.goalsPercentile);
                  return (
                    <TableRow key={loc.locationCode}>
                      <TableCell className="pl-4 font-semibold text-foreground">
                        {LOCATION_LABELS[loc.locationCode] ?? loc.locationCode}
                      </TableCell>
                      <TableCell className="text-right text-foreground">
                        {loc.shots ?? 0}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {loc.shotsLeagueAvg != null
                          ? loc.shotsLeagueAvg.toFixed(1)
                          : "—"}
                      </TableCell>
                      <TableCell className="text-right font-semibold text-foreground">
                        {loc.goals ?? 0}
                      </TableCell>
                      <TableCell className="text-right font-bold text-foreground">
                        {formatPct(loc.shootingPctg)}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {formatPct(loc.shootingPctgLeagueAvg)}
                      </TableCell>
                      <TableCell className="pr-4 text-right">
                        {gPct != null ? (
                          <Badge
                            variant={gPct >= 85 ? "success" : "secondary"}
                            className="tabular-nums"
                          >
                            {ordinal(gPct)}
                          </Badge>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Skater Deep EDGE Breakdown */}
      {deepResp?.position === "skater" && deepResp.data && (
        <SkaterDeepEdgeSection
          deep={deepResp.data as SkaterEdgeDeepPayload}
          isMetric={isMetric}
          speedUnit={speedUnit}
        />
      )}
    </div>
  );
}

function SkaterDeepEdgeSection({
  deep,
  isMetric,
  speedUnit,
}: {
  deep: SkaterEdgeDeepPayload;
  isMetric: boolean;
  speedUnit: string;
}) {
  const bursts = deep.speedDetail?.topSkatingSpeeds ?? [];
  const shots = deep.shotSpeedDetail?.hardestShots ?? [];
  const zoneRows = deep.zoneTimeDetail?.zoneTimeDetails ?? [];

  if (bursts.length === 0 && shots.length === 0 && zoneRows.length === 0) {
    return null;
  }

  return (
    <div className="space-y-4">
      {zoneRows.length > 0 && (
        <Card className="overflow-hidden">
          <CardHeader className="px-4 pt-4 pb-3">
            <CardTitle>Zone Time by Strength State</CardTitle>
            <CardDescription>
              Even Strength, Power Play, and Penalty Kill zone shares vs NHL avg
            </CardDescription>
          </CardHeader>
          <Separator />
          <CardContent className="px-0 pt-0 pb-1">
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
                {zoneRows.map((z, idx) => (
                  <TableRow key={z.strengthCode ?? idx}>
                    <TableCell className="pl-4 font-bold uppercase text-foreground">
                      {z.strengthCode ?? "ALL"}
                    </TableCell>
                    <TableCell className="text-right font-bold tabular-nums">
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
        {bursts.length > 0 && (
          <Card className="overflow-hidden">
            <CardHeader className="px-4 pt-4 pb-2.5">
              <div className="flex items-center gap-2">
                <Zap className="size-4 text-primary" />
                <CardTitle className="text-base">
                  Top Skating Speed Bursts
                </CardTitle>
              </div>
            </CardHeader>
            <Separator />
            <CardContent className="divide-y divide-border/70 p-0">
              {bursts.slice(0, 5).map((b, i) => {
                const val = isMetric
                  ? b.skatingSpeed?.metric
                  : b.skatingSpeed?.imperial;
                return (
                  <div
                    key={`${b.gameDate ?? i}-${i}`}
                    className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs"
                  >
                    <div className="text-muted-foreground">
                      {b.gameDate ?? "Game"}
                      {b.awayTeam?.abbrev && b.homeTeam?.abbrev
                        ? ` • ${b.awayTeam.abbrev} @ ${b.homeTeam.abbrev}`
                        : ""}
                    </div>
                    <Badge
                      variant="secondary"
                      className="font-bold tabular-nums"
                    >
                      {val != null ? `${val.toFixed(2)} ${speedUnit}` : "—"}
                    </Badge>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}

        {shots.length > 0 && (
          <Card className="overflow-hidden">
            <CardHeader className="px-4 pt-4 pb-2.5">
              <div className="flex items-center gap-2">
                <Crosshair className="size-4 text-primary" />
                <CardTitle className="text-base">
                  Hardest Shot Attempts
                </CardTitle>
              </div>
            </CardHeader>
            <Separator />
            <CardContent className="divide-y divide-border/70 p-0">
              {shots.slice(0, 5).map((s, i) => {
                const val = isMetric
                  ? s.shotSpeed?.metric
                  : s.shotSpeed?.imperial;
                return (
                  <div
                    key={`${s.gameDate ?? i}-${i}`}
                    className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs"
                  >
                    <div className="text-muted-foreground">
                      {s.gameDate ?? "Game"}
                      {s.awayTeam?.abbrev && s.homeTeam?.abbrev
                        ? ` • ${s.awayTeam.abbrev} @ ${s.homeTeam.abbrev}`
                        : ""}
                    </div>
                    <Badge
                      variant="secondary"
                      className="font-bold tabular-nums"
                    >
                      {val != null ? `${val.toFixed(2)} ${speedUnit}` : "—"}
                    </Badge>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

function GoalieDeepEdgeSection({ deep }: { deep: GoalieEdgeDeepPayload }) {
  const fiveOnFiveGames = deep.fiveOnFiveDetail?.last10Games ?? [];
  const strengthSplits = deep.savePctgDetail?.savePctgDetails ?? [];

  if (fiveOnFiveGames.length === 0 && strengthSplits.length === 0) {
    return null;
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {strengthSplits.length > 0 && (
        <Card className="overflow-hidden">
          <CardHeader className="px-4 pt-4 pb-3">
            <CardTitle className="text-base">Save % by Strength</CardTitle>
          </CardHeader>
          <Separator />
          <CardContent className="px-0 pt-0 pb-1">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-4">Strength</TableHead>
                  <TableHead className="text-right">
                    <StatHeaderTooltip abbr="SV%" />
                  </TableHead>
                  <TableHead className="pr-4 text-right">NHL Avg</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {strengthSplits.map((row, idx) => (
                  <TableRow key={row.strengthCode ?? idx}>
                    <TableCell className="pl-4 font-bold uppercase text-foreground">
                      {row.strengthCode ?? "ALL"}
                    </TableCell>
                    <TableCell className="text-right font-bold tabular-nums">
                      {formatSavePct(row.savePctg)}
                    </TableCell>
                    <TableCell className="pr-4 text-right text-muted-foreground tabular-nums">
                      {formatSavePct(row.leagueAvg)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {fiveOnFiveGames.length > 0 && (
        <Card className="overflow-hidden">
          <CardHeader className="px-4 pt-4 pb-3">
            <CardTitle className="text-base">Recent 5v5 EDGE Log</CardTitle>
          </CardHeader>
          <Separator />
          <CardContent className="divide-y divide-border/70 p-0">
            {fiveOnFiveGames.slice(0, 6).map((g, i) => (
              <div
                key={`${g.gameDate ?? i}-${i}`}
                className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs"
              >
                <div className="text-muted-foreground">
                  {g.gameDate ?? "Game"}
                  {g.awayTeam?.abbrev && g.homeTeam?.abbrev
                    ? ` • ${g.awayTeam.abbrev} @ ${g.homeTeam.abbrev}`
                    : ""}
                </div>
                <div className="flex items-center gap-2 tabular-nums">
                  {g.shots != null && (
                    <span className="text-muted-foreground">
                      {g.shots - (g.goalsAgainst ?? 0)}/{g.shots}
                    </span>
                  )}
                  <Badge variant="secondary" className="font-bold">
                    {formatSavePct(g.savePctg)}
                  </Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
