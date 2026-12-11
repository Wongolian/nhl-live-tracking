"use client";

import Image from "next/image";
import Link from "next/link";
import useSWR from "swr";
import {
  ArrowLeftRight,
  ExternalLink,
  Gauge,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { jsonFetcher } from "@/lib/fetcher";
import { formatPct } from "@/lib/formatters";
import type { EdgeTeamDetail, NhlStandingsTeam } from "@/lib/nhl";
import {
  calculatePointsPace,
  type RemainingScheduleSummary,
} from "@/lib/schedule-strength";
import {
  getAllTeams,
  getTeamLogoUrl,
  getTeamPrimaryColor,
  type NhlTeam,
} from "@/lib/teams";
import { useUnitSystem } from "@/lib/units";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";

interface TeamComparePayload {
  team: NhlTeam;
  standing: NhlStandingsTeam | null;
  teamEdge: EdgeTeamDetail | null;
  remainingSchedule: RemainingScheduleSummary;
}

const ALL_TEAMS = getAllTeams().sort((a, b) =>
  a.fullName.localeCompare(b.fullName)
);

const TEAM_PRESETS = [
  { label: "EDM vs COL", a: "EDM", b: "COL" },
  { label: "FLA vs TBL", a: "FLA", b: "TBL" },
  { label: "CAR vs NYR", a: "CAR", b: "NYR" },
  { label: "DAL vs VGK", a: "DAL", b: "VGK" },
  { label: "TOR vs MTL", a: "TOR", b: "MTL" },
];

function TeamRow({
  label,
  aVal,
  bVal,
  aText,
  bText,
  aSub,
  bSub,
  lowerIsBetter = false,
  aColor,
  bColor,
}: {
  label: string;
  aVal: number | null | undefined;
  bVal: number | null | undefined;
  aText: string;
  bText: string;
  aSub?: string | null;
  bSub?: string | null;
  lowerIsBetter?: boolean;
  aColor: string;
  bColor: string;
}) {
  const hasA = aVal != null && !Number.isNaN(aVal);
  const hasB = bVal != null && !Number.isNaN(bVal);

  let winner: "a" | "b" | "tie" | null = null;
  if (hasA && hasB) {
    if (Math.abs(aVal - bVal) < 1e-6) winner = "tie";
    else if (lowerIsBetter) winner = aVal < bVal ? "a" : "b";
    else winner = aVal > bVal ? "a" : "b";
  }

  let aPct = 50;
  let bPct = 50;
  if (hasA && hasB) {
    const absA = Math.max(0, Math.abs(aVal));
    const absB = Math.max(0, Math.abs(bVal));
    const total = absA + absB;
    if (total > 0) {
      aPct = lowerIsBetter
        ? Math.round((absB / total) * 100)
        : Math.round((absA / total) * 100);
      aPct = Math.max(12, Math.min(88, aPct));
      bPct = 100 - aPct;
    }
  }

  return (
    <div className="space-y-1.5 py-2.5 first:pt-1 last:pb-1">
      <div className="grid grid-cols-[1fr_auto_1fr] items-baseline gap-2 sm:gap-4">
        <div className="flex items-baseline gap-1.5">
          <span
            className={cn(
              "text-sm tabular-nums sm:text-base",
              winner === "a"
                ? "font-bold text-foreground"
                : "font-medium text-muted-foreground"
            )}
          >
            {aText}
          </span>
          {aSub && (
            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground tabular-nums">
              {aSub}
            </span>
          )}
        </div>
        <div className="text-center text-xs font-medium text-muted-foreground">
          {label}
        </div>
        <div className="flex items-baseline justify-end gap-1.5">
          {bSub && (
            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground tabular-nums">
              {bSub}
            </span>
          )}
          <span
            className={cn(
              "text-sm tabular-nums sm:text-base",
              winner === "b"
                ? "font-bold text-foreground"
                : "font-medium text-muted-foreground"
            )}
          >
            {bText}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1">
        <div className="flex h-1.5 justify-end overflow-hidden rounded-l-full bg-muted/70">
          <div
            className="h-full rounded-l-full transition-all duration-300"
            style={{
              width: hasA ? `${aPct}%` : "0%",
              backgroundColor: aColor,
              opacity: winner === "a" || winner === "tie" ? 0.95 : 0.4,
            }}
          />
        </div>
        <div className="flex h-1.5 justify-start overflow-hidden rounded-r-full bg-muted/70">
          <div
            className="h-full rounded-r-full transition-all duration-300"
            style={{
              width: hasB ? `${bPct}%` : "0%",
              backgroundColor: bColor,
              opacity: winner === "b" || winner === "tie" ? 0.95 : 0.4,
            }}
          />
        </div>
      </div>
    </div>
  );
}

function TeamSlotCard({
  abbrev,
  payload,
  onSelect,
  isDark,
}: {
  abbrev: string;
  payload?: TeamComparePayload;
  onSelect: (nextAbbrev: string) => void;
  isDark: boolean;
}) {
  const logo = getTeamLogoUrl(abbrev, isDark ? "dark" : "light");
  const color = getTeamPrimaryColor(abbrev, "#334155");
  const standing = payload?.standing;

  return (
    <Card
      className="overflow-hidden"
      style={{
        backgroundImage: `linear-gradient(115deg, ${color}24 0%, transparent 65%)`,
      }}
    >
      <div className="space-y-3 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Image
              src={logo}
              alt={abbrev}
              width={48}
              height={48}
              unoptimized
              className="size-12 shrink-0 object-contain"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="secondary" className="text-[10px]">
                  {payload?.team.division ?? "NHL"}
                </Badge>
                {standing && (
                  <Badge variant="outline" className="text-[10px] tabular-nums">
                    #{standing.leagueSequence} NHL
                  </Badge>
                )}
              </div>
              <h2 className="mt-0.5 truncate text-lg font-bold text-foreground">
                {payload?.team.fullName ?? abbrev}
              </h2>
              {standing && (
                <div className="text-xs text-muted-foreground tabular-nums">
                  {standing.wins}-{standing.losses}-{standing.otLosses} •{" "}
                  {standing.points} pts
                </div>
              )}
            </div>
          </div>

          <select
            aria-label="Select NHL team"
            value={abbrev}
            onChange={(e) => onSelect(e.target.value)}
            className="h-8 rounded-md border border-input bg-background px-2 text-xs font-medium text-foreground shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {ALL_TEAMS.map((t) => (
              <option key={t.abbrev} value={t.abbrev}>
                {t.abbrev} — {t.commonName}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between border-t border-border/60 pt-2 text-xs">
          <span className="text-muted-foreground">
            {payload?.team.conference ?? ""} Conference
          </span>
          <Link
            href={`/teams/${abbrev}`}
            className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
          >
            Team hub
            <ExternalLink className="size-3" />
          </Link>
        </div>
      </div>
    </Card>
  );
}

export function TeamCompareClient({
  teamA,
  teamB,
  onChangeTeams,
}: {
  teamA: string;
  teamB: string;
  onChangeTeams: (nextA: string, nextB: string) => void;
}) {
  const isDark = useIsDarkTheme();
  const unit = useUnitSystem();
  const isMetric = unit === "metric";
  const speedUnit = isMetric ? "km/h" : "mph";
  const distUnit = isMetric ? "km" : "mi";

  const { data: dataA, isLoading: loadingA } = useSWR<TeamComparePayload>(
    `/api/teams/${teamA}/compare`,
    jsonFetcher,
    { revalidateOnFocus: false }
  );
  const { data: dataB, isLoading: loadingB } = useSWR<TeamComparePayload>(
    `/api/teams/${teamB}/compare`,
    jsonFetcher,
    { revalidateOnFocus: false }
  );

  const aColor = getTeamPrimaryColor(teamA, "#2563eb");
  const bColorRaw = getTeamPrimaryColor(teamB, "#e11d48");
  const bColor =
    bColorRaw.toLowerCase() === aColor.toLowerCase() ? "#0ea5e9" : bColorRaw;

  const sA = dataA?.standing;
  const sB = dataB?.standing;
  const eA = dataA?.teamEdge;
  const eB = dataB?.teamEdge;
  const sosA = dataA?.remainingSchedule;
  const sosB = dataB?.remainingSchedule;

  const paceA = calculatePointsPace(sA?.points, sA?.gamesPlayed);
  const paceB = calculatePointsPace(sB?.points, sB?.gamesPlayed);
  const gfPgA = sA && sA.gamesPlayed > 0 ? sA.goalFor / sA.gamesPlayed : null;
  const gfPgB = sB && sB.gamesPlayed > 0 ? sB.goalFor / sB.gamesPlayed : null;
  const gaPgA =
    sA && sA.gamesPlayed > 0 ? sA.goalAgainst / sA.gamesPlayed : null;
  const gaPgB =
    sB && sB.gamesPlayed > 0 ? sB.goalAgainst / sB.gamesPlayed : null;

  const hdA = eA?.sogSummary?.find((s) => s.locationCode === "high");
  const hdB = eB?.sogSummary?.find((s) => s.locationCode === "high");

  const topSpeedA = isMetric
    ? eA?.skatingSpeed?.speedMax?.metric
    : eA?.skatingSpeed?.speedMax?.imperial;
  const topSpeedB = isMetric
    ? eB?.skatingSpeed?.speedMax?.metric
    : eB?.skatingSpeed?.speedMax?.imperial;

  const topShotA = isMetric
    ? eA?.shotSpeed?.topShotSpeed?.metric
    : eA?.shotSpeed?.topShotSpeed?.imperial;
  const topShotB = isMetric
    ? eB?.shotSpeed?.topShotSpeed?.metric
    : eB?.shotSpeed?.topShotSpeed?.imperial;

  const distA = isMetric
    ? eA?.distanceSkated?.total?.metric
    : eA?.distanceSkated?.total?.imperial;
  const distB = isMetric
    ? eB?.distanceSkated?.total?.metric
    : eB?.distanceSkated?.total?.imperial;

  return (
    <div className="space-y-5">
      {/* Presets */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-xs font-medium text-muted-foreground">
          Featured club matchups:
        </span>
        {TEAM_PRESETS.map((p) => {
          const active =
            (teamA === p.a && teamB === p.b) ||
            (teamA === p.b && teamB === p.a);
          return (
            <Button
              key={p.label}
              type="button"
              size="sm"
              variant={active ? "default" : "outline"}
              className="h-7 rounded-full px-3 text-xs"
              onClick={() => onChangeTeams(p.a, p.b)}
            >
              {p.label}
            </Button>
          );
        })}
      </div>

      {/* Team Pickers */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_auto_1fr] md:items-center">
        <TeamSlotCard
          abbrev={teamA}
          payload={dataA}
          onSelect={(next) => onChangeTeams(next, teamB)}
          isDark={isDark}
        />
        <div className="flex justify-center">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-9 rounded-full"
            onClick={() => onChangeTeams(teamB, teamA)}
            aria-label="Swap teams"
          >
            <ArrowLeftRight className="size-4" />
          </Button>
        </div>
        <TeamSlotCard
          abbrev={teamB}
          payload={dataB}
          onSelect={(next) => onChangeTeams(teamA, next)}
          isDark={isDark}
        />
      </div>

      {(loadingA || loadingB) && (!dataA || !dataB) ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Skeleton className="h-96 w-full rounded-xl" />
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Standings & Playoff Pace */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Trophy className="size-4 text-primary" />
                Standings, Pace &amp; Schedule Difficulty
              </CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border/50">
              <TeamRow
                label="Points"
                aVal={sA?.points}
                bVal={sB?.points}
                aText={sA ? String(sA.points) : "—"}
                bText={sB ? String(sB.points) : "—"}
                aColor={aColor}
                bColor={bColor}
              />
              <TeamRow
                label="84-Game Points Pace"
                aVal={paceA}
                bVal={paceB}
                aText={paceA != null ? `${paceA} pts` : "—"}
                bText={paceB != null ? `${paceB} pts` : "—"}
                aColor={aColor}
                bColor={bColor}
              />
              <TeamRow
                label="Points %"
                aVal={sA?.pointPctg}
                bVal={sB?.pointPctg}
                aText={sA ? sA.pointPctg.toFixed(3).replace(/^0/, "") : "—"}
                bText={sB ? sB.pointPctg.toFixed(3).replace(/^0/, "") : "—"}
                aColor={aColor}
                bColor={bColor}
              />
              <TeamRow
                label="Goals For / Game"
                aVal={gfPgA}
                bVal={gfPgB}
                aText={gfPgA != null ? gfPgA.toFixed(2) : "—"}
                bText={gfPgB != null ? gfPgB.toFixed(2) : "—"}
                aColor={aColor}
                bColor={bColor}
              />
              <TeamRow
                label="Goals Against / Game"
                aVal={gaPgA}
                bVal={gaPgB}
                aText={gaPgA != null ? gaPgA.toFixed(2) : "—"}
                bText={gaPgB != null ? gaPgB.toFixed(2) : "—"}
                lowerIsBetter
                aColor={aColor}
                bColor={bColor}
              />
              <TeamRow
                label="Goal Differential"
                aVal={sA?.goalDifferential}
                bVal={sB?.goalDifferential}
                aText={
                  sA
                    ? `${sA.goalDifferential > 0 ? "+" : ""}${sA.goalDifferential}`
                    : "—"
                }
                bText={
                  sB
                    ? `${sB.goalDifferential > 0 ? "+" : ""}${sB.goalDifferential}`
                    : "—"
                }
                aColor={aColor}
                bColor={bColor}
              />
              <TeamRow
                label="Remaining Opp. Pt% (Easier = Better)"
                aVal={sosA?.avgOppPointsPct}
                bVal={sosB?.avgOppPointsPct}
                aText={
                  sosA?.avgOppPointsPct != null
                    ? sosA.avgOppPointsPct.toFixed(3).replace(/^0/, "")
                    : "—"
                }
                bText={
                  sosB?.avgOppPointsPct != null
                    ? sosB.avgOppPointsPct.toFixed(3).replace(/^0/, "")
                    : "—"
                }
                aSub={sosA?.sosTier}
                bSub={sosB?.sosTier}
                lowerIsBetter
                aColor={aColor}
                bColor={bColor}
              />
              <TeamRow
                label="Back-to-Backs Left"
                aVal={sosA?.backToBacks}
                bVal={sosB?.backToBacks}
                aText={sosA ? String(sosA.backToBacks) : "—"}
                bText={sosB ? String(sosB.backToBacks) : "—"}
                lowerIsBetter
                aColor={aColor}
                bColor={bColor}
              />
            </CardContent>
          </Card>

          {/* NHL Team EDGE Head-to-Head */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Gauge className="size-4 text-primary" />
                NHL EDGE Team Tracking
                <span className="ml-auto inline-flex items-center gap-1 text-[11px] font-normal text-muted-foreground">
                  <TrendingUp className="size-3" />
                  Badges show NHL rank
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border/50">
              <TeamRow
                label={`Top Skating Speed (${speedUnit})`}
                aVal={topSpeedA}
                bVal={topSpeedB}
                aText={
                  topSpeedA != null
                    ? `${topSpeedA.toFixed(2)} ${speedUnit}`
                    : "—"
                }
                bText={
                  topSpeedB != null
                    ? `${topSpeedB.toFixed(2)} ${speedUnit}`
                    : "—"
                }
                aSub={
                  eA?.skatingSpeed?.speedMax?.rank
                    ? `#${eA.skatingSpeed.speedMax.rank}`
                    : null
                }
                bSub={
                  eB?.skatingSpeed?.speedMax?.rank
                    ? `#${eB.skatingSpeed.speedMax.rank}`
                    : null
                }
                aColor={aColor}
                bColor={bColor}
              />
              <TeamRow
                label={isMetric ? "32+ km/h Bursts" : "20+ mph Bursts"}
                aVal={eA?.skatingSpeed?.burstsOver20?.value}
                bVal={eB?.skatingSpeed?.burstsOver20?.value}
                aText={
                  eA?.skatingSpeed?.burstsOver20?.value?.toLocaleString() ?? "—"
                }
                bText={
                  eB?.skatingSpeed?.burstsOver20?.value?.toLocaleString() ?? "—"
                }
                aSub={
                  eA?.skatingSpeed?.burstsOver20?.rank
                    ? `#${eA.skatingSpeed.burstsOver20.rank}`
                    : null
                }
                bSub={
                  eB?.skatingSpeed?.burstsOver20?.rank
                    ? `#${eB.skatingSpeed.burstsOver20.rank}`
                    : null
                }
                aColor={aColor}
                bColor={bColor}
              />
              <TeamRow
                label={`Hardest Shot (${speedUnit})`}
                aVal={topShotA}
                bVal={topShotB}
                aText={
                  topShotA != null ? `${topShotA.toFixed(1)} ${speedUnit}` : "—"
                }
                bText={
                  topShotB != null ? `${topShotB.toFixed(1)} ${speedUnit}` : "—"
                }
                aSub={
                  eA?.shotSpeed?.topShotSpeed?.rank
                    ? `#${eA.shotSpeed.topShotSpeed.rank}`
                    : null
                }
                bSub={
                  eB?.shotSpeed?.topShotSpeed?.rank
                    ? `#${eB.shotSpeed.topShotSpeed.rank}`
                    : null
                }
                aColor={aColor}
                bColor={bColor}
              />
              <TeamRow
                label="90+ mph Shot Attempts"
                aVal={eA?.shotSpeed?.shotAttemptsOver90?.value}
                bVal={eB?.shotSpeed?.shotAttemptsOver90?.value}
                aText={
                  eA?.shotSpeed?.shotAttemptsOver90?.value?.toLocaleString() ??
                  "—"
                }
                bText={
                  eB?.shotSpeed?.shotAttemptsOver90?.value?.toLocaleString() ??
                  "—"
                }
                aSub={
                  eA?.shotSpeed?.shotAttemptsOver90?.rank
                    ? `#${eA.shotSpeed.shotAttemptsOver90.rank}`
                    : null
                }
                bSub={
                  eB?.shotSpeed?.shotAttemptsOver90?.rank
                    ? `#${eB.shotSpeed.shotAttemptsOver90.rank}`
                    : null
                }
                aColor={aColor}
                bColor={bColor}
              />
              <TeamRow
                label={`Total Skating Distance (${distUnit})`}
                aVal={distA}
                bVal={distB}
                aText={distA != null ? `${distA.toFixed(0)} ${distUnit}` : "—"}
                bText={distB != null ? `${distB.toFixed(0)} ${distUnit}` : "—"}
                aSub={
                  eA?.distanceSkated?.total?.rank
                    ? `#${eA.distanceSkated.total.rank}`
                    : null
                }
                bSub={
                  eB?.distanceSkated?.total?.rank
                    ? `#${eB.distanceSkated.total.rank}`
                    : null
                }
                aColor={aColor}
                bColor={bColor}
              />
              <TeamRow
                label="Offensive Zone Time %"
                aVal={eA?.zoneTimeDetails?.offensiveZonePctg}
                bVal={eB?.zoneTimeDetails?.offensiveZonePctg}
                aText={formatPct(eA?.zoneTimeDetails?.offensiveZonePctg)}
                bText={formatPct(eB?.zoneTimeDetails?.offensiveZonePctg)}
                aSub={
                  eA?.zoneTimeDetails?.offensiveZoneRank
                    ? `#${eA.zoneTimeDetails.offensiveZoneRank}`
                    : null
                }
                bSub={
                  eB?.zoneTimeDetails?.offensiveZoneRank
                    ? `#${eB.zoneTimeDetails.offensiveZoneRank}`
                    : null
                }
                aColor={aColor}
                bColor={bColor}
              />
              <TeamRow
                label="High-Danger Goals"
                aVal={hdA?.goals}
                bVal={hdB?.goals}
                aText={hdA?.goals != null ? String(hdA.goals) : "—"}
                bText={hdB?.goals != null ? String(hdB.goals) : "—"}
                aSub={hdA?.goalsRank ? `#${hdA.goalsRank}` : null}
                bSub={hdB?.goalsRank ? `#${hdB.goalsRank}` : null}
                aColor={aColor}
                bColor={bColor}
              />
              <TeamRow
                label="High-Danger SH%"
                aVal={hdA?.shootingPctg}
                bVal={hdB?.shootingPctg}
                aText={formatPct(hdA?.shootingPctg)}
                bText={formatPct(hdB?.shootingPctg)}
                aSub={
                  hdA?.shootingPctgRank ? `#${hdA.shootingPctgRank}` : null
                }
                bSub={
                  hdB?.shootingPctgRank ? `#${hdB.shootingPctgRank}` : null
                }
                aColor={aColor}
                bColor={bColor}
              />
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
