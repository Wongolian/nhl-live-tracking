"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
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
  calculateShotExpectedGoal,
  classifyPlayStrength,
  matchesFlowSituation,
  type GameFlowSituation,
} from "@/lib/expected-goals";
import { parseToiSeconds } from "@/lib/formatters";
import type { NhlPlayByPlayResponse, NhlRosterSpot } from "@/lib/nhl";
import { getDistinctTeamBarColors, getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";

type FlowMetric = "xg" | "sog" | "attempts";

interface TimelinePoint {
  minute: number;
  awayXg: number;
  homeXg: number;
  awaySog: number;
  homeSog: number;
  awayAtt: number;
  homeAtt: number;
  teamSide?: "away" | "home";
  isGoal?: boolean;
}

interface GoalMarker {
  eventId: number;
  minute: number;
  isAway: boolean;
  yVal: number;
  shotXg: number;
  scorer: string;
  time: string;
  period: number;
  shotType: string | null;
}

const SHOT_ATTEMPT_TYPES = new Set([
  "goal",
  "shot-on-goal",
  "missed-shot",
  "blocked-shot",
]);

const SITUATION_OPTIONS: { id: GameFlowSituation; label: string }[] = [
  { id: "all", label: "All Situations" },
  { id: "5v5", label: "5v5" },
  { id: "special", label: "Special Teams" },
];

function buildStepPath(
  points: TimelinePoint[],
  xFor: (min: number) => number,
  yFor: (val: number) => number,
  pickVal: (p: TimelinePoint) => number,
  endMinute: number
): string {
  if (points.length === 0) return "";
  const parts: string[] = [];
  let prevY = yFor(pickVal(points[0]));
  parts.push(`M ${xFor(points[0].minute).toFixed(1)} ${prevY.toFixed(1)}`);

  for (let i = 1; i < points.length; i++) {
    const x = xFor(points[i].minute);
    const y = yFor(pickVal(points[i]));
    // Classic step-after horizontal then vertical jump
    parts.push(`H ${x.toFixed(1)} V ${y.toFixed(1)}`);
    prevY = y;
  }

  const lastX = xFor(endMinute);
  parts.push(`H ${lastX.toFixed(1)}`);
  return parts.join(" ");
}

export function MomentumChart({
  playByPlay,
}: {
  playByPlay: NhlPlayByPlayResponse;
}) {
  const isDark = useIsDarkTheme();
  const [metric, setMetric] = useState<FlowMetric>("xg");
  const [situation, setSituation] = useState<GameFlowSituation>("all");
  const [hoveredGoalId, setHoveredGoalId] = useState<number | null>(null);

  const awayTeam = playByPlay.awayTeam;
  const homeTeam = playByPlay.homeTeam;
  const [awayColor, homeColor] = getDistinctTeamBarColors(
    awayTeam.abbrev,
    homeTeam.abbrev,
    isDark,
    "#2563eb",
    "#dc2626"
  );

  const awayLogo =
    getTeamLogoUrl(awayTeam.abbrev, isDark ? "dark" : "light") || awayTeam.logo;
  const homeLogo =
    getTeamLogoUrl(homeTeam.abbrev, isDark ? "dark" : "light") || homeTeam.logo;

  const rosterMap = useMemo(() => {
    const map = new Map<number, NhlRosterSpot>();
    for (const s of playByPlay.rosterSpots ?? []) {
      map.set(s.playerId, s);
    }
    return map;
  }, [playByPlay.rosterSpots]);

  const { points, goals, maxMinute, lastMinute, maxY } = useMemo(() => {
    const pts: TimelinePoint[] = [
      {
        minute: 0,
        awayXg: 0,
        homeXg: 0,
        awaySog: 0,
        homeSog: 0,
        awayAtt: 0,
        homeAtt: 0,
      },
    ];
    const goalMarkers: GoalMarker[] = [];

    let awayXg = 0;
    let homeXg = 0;
    let awaySog = 0;
    let homeSog = 0;
    let awayAtt = 0;
    let homeAtt = 0;
    let maxMin = 60;
    let lastMin = 0;

    let prevShotSec = -999;
    let prevShotTeamId: number | null = null;
    let prevShotPeriod = -1;

    for (const play of playByPlay.plays ?? []) {
      if (play.periodDescriptor?.periodType === "SO") continue;
      if (!SHOT_ATTEMPT_TYPES.has(play.typeDescKey)) continue;

      const periodNum = play.periodDescriptor?.number ?? 1;
      const elapsedSec = parseToiSeconds(play.timeInPeriod);
      const minute = (periodNum - 1) * 20 + elapsedSec / 60;
      if (minute > lastMin) lastMin = minute;
      if (minute > maxMin) maxMin = Math.ceil(minute / 5) * 5;

      const ownerId = play.details?.eventOwnerTeamId;
      const isAway = ownerId === awayTeam.id;
      const isHome = ownerId === homeTeam.id;
      if (!isAway && !isHome) continue;

      const strength = classifyPlayStrength(play, awayTeam.id ?? -1);
      // Heuristic xG flags matching public hockey models when PBP lacks explicit transition tags:
      // - Rebound: same-team unblocked shot within 3s of prior unblocked attempt
      // - Rush: opposing-team unblocked shot 1-5s after transition
      const isRebound =
        play.typeDescKey !== "blocked-shot" &&
        periodNum === prevShotPeriod &&
        ownerId === prevShotTeamId &&
        elapsedSec - prevShotSec >= 0 &&
        elapsedSec - prevShotSec <= 3;

      const isRush =
        play.typeDescKey !== "blocked-shot" &&
        periodNum === prevShotPeriod &&
        ownerId !== prevShotTeamId &&
        elapsedSec - prevShotSec >= 1 &&
        elapsedSec - prevShotSec <= 5;

      if (play.typeDescKey !== "blocked-shot") {
        prevShotSec = elapsedSec;
        prevShotTeamId = ownerId ?? null;
        prevShotPeriod = periodNum;
      }

      if (!matchesFlowSituation(strength, situation)) continue;

      const hasCoords =
        typeof play.details?.xCoord === "number" &&
        typeof play.details?.yCoord === "number";
      const shotXg = hasCoords
        ? calculateShotExpectedGoal({
            xCoord: play.details!.xCoord!,
            yCoord: play.details!.yCoord!,
            shotType: play.details?.shotType,
            typeDescKey: play.typeDescKey,
            isRebound,
            isRush,
            isPowerPlay: strength.isPowerPlay,
            isShortHanded: strength.isShortHanded,
            isEmptyNet: strength.isEmptyNet,
          })
        : 0;

      if (isAway) {
        awayAtt += 1;
        awayXg += shotXg;
      } else {
        homeAtt += 1;
        homeXg += shotXg;
      }

      if (play.typeDescKey === "goal" || play.typeDescKey === "shot-on-goal") {
        if (isAway) awaySog += 1;
        else homeSog += 1;
      }

      pts.push({
        minute,
        awayXg,
        homeXg,
        awaySog,
        homeSog,
        awayAtt,
        homeAtt,
        teamSide: isAway ? "away" : "home",
        isGoal: play.typeDescKey === "goal",
      });

      if (play.typeDescKey === "goal") {
        const pid = play.details?.scoringPlayerId;
        const spot = pid ? rosterMap.get(pid) : undefined;
        const scorer = spot
          ? `${spot.firstName?.default?.[0] ?? ""}. ${spot.lastName?.default ?? ""}`.trim()
          : isAway
            ? awayTeam.abbrev
            : homeTeam.abbrev;
        const yVal =
          metric === "xg"
            ? isAway
              ? awayXg
              : homeXg
            : metric === "sog"
              ? isAway
                ? awaySog
                : homeSog
              : isAway
                ? awayAtt
                : homeAtt;

        goalMarkers.push({
          eventId: play.eventId,
          minute,
          isAway,
          yVal,
          shotXg,
          scorer,
          time: play.timeInPeriod ?? "",
          period: periodNum,
          shotType: play.details?.shotType ?? null,
        });
      }
    }

    const last = pts[pts.length - 1];
    const peak =
      metric === "xg"
        ? Math.max(last.awayXg, last.homeXg, 1.0)
        : metric === "sog"
          ? Math.max(last.awaySog, last.homeSog, 5)
          : Math.max(last.awayAtt, last.homeAtt, 10);

    const roundedMaxY =
      metric === "xg"
        ? Math.ceil(peak * 2) / 2 + 0.25
        : Math.ceil(peak / 5) * 5;

    return {
      points: pts,
      goals: goalMarkers,
      maxMinute: maxMin,
      lastMinute: Math.max(lastMin, 1),
      maxY: roundedMaxY,
    };
  }, [
    playByPlay.plays,
    awayTeam.id,
    awayTeam.abbrev,
    homeTeam.id,
    homeTeam.abbrev,
    metric,
    situation,
    rosterMap,
  ]);

  if (points.length <= 1 && situation === "all") return null;

  const width = 720;
  const height = 240;
  const padL = 42;
  const padR = 18;
  const padT = 18;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const xFor = (min: number) => padL + (min / maxMinute) * plotW;
  const yFor = (val: number) => padT + plotH - (val / maxY) * plotH;

  const pickAway = (p: TimelinePoint) =>
    metric === "xg" ? p.awayXg : metric === "sog" ? p.awaySog : p.awayAtt;
  const pickHome = (p: TimelinePoint) =>
    metric === "xg" ? p.homeXg : metric === "sog" ? p.homeSog : p.homeAtt;

  const endMin = Math.min(maxMinute, Math.max(lastMinute, 1));
  const awayPath = buildStepPath(points, xFor, yFor, pickAway, endMin);
  const homePath = buildStepPath(points, xFor, yFor, pickHome, endMin);

  const lastPoint = points[points.length - 1];
  const awayTotalText =
    metric === "xg"
      ? lastPoint.awayXg.toFixed(2)
      : String(metric === "sog" ? lastPoint.awaySog : lastPoint.awayAtt);
  const homeTotalText =
    metric === "xg"
      ? lastPoint.homeXg.toFixed(2)
      : String(metric === "sog" ? lastPoint.homeSog : lastPoint.homeAtt);

  const yTicks = [0, maxY * 0.25, maxY * 0.5, maxY * 0.75, maxY];
  const periodMarks = [
    { min: 20, label: "End 1st" },
    { min: 40, label: "End 2nd" },
    ...(maxMinute > 60 ? [{ min: 60, label: "OT" }] : []),
  ];

  const hoveredGoal =
    hoveredGoalId != null
      ? goals.find((g) => g.eventId === hoveredGoalId) ?? null
      : null;

  return (
    <Card>
      <CardHeader className="gap-3 pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="text-base font-bold">
              Game Flow &amp; Expected Goals
            </CardTitle>
            <CardDescription className="mt-0.5">
              Cumulative{" "}
              {metric === "xg"
                ? "expected goals (xGF)"
                : metric === "sog"
                  ? "shots on goal"
                  : "shot attempts"}{" "}
              • Team logos mark goals scored
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex rounded-lg border border-border bg-muted/50 p-0.5">
              {(
                [
                  { id: "xg", label: "xGF" },
                  { id: "sog", label: "SOG" },
                  { id: "attempts", label: "Attempts" },
                ] as const
              ).map((opt) => (
                <Button
                  key={opt.id}
                  type="button"
                  size="xs"
                  variant={metric === opt.id ? "default" : "ghost"}
                  onClick={() => setMetric(opt.id)}
                >
                  {opt.label}
                </Button>
              ))}
            </div>

            <div className="inline-flex rounded-lg border border-border bg-muted/50 p-0.5">
              {SITUATION_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSituation(opt.id)}
                  className={cn(
                    "cursor-pointer rounded-md px-2 py-1 text-[0.6875rem] font-semibold transition-colors",
                    situation === opt.id
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Centered Matchup Total Banner (like MoneyPuck / NaturalStatTrick) */}
        <div className="flex items-center justify-center gap-3 rounded-xl border border-border/70 bg-muted/30 px-4 py-2">
          <div className="flex items-center gap-2">
            <span
              className="size-2.5 rounded-full"
              style={{ backgroundColor: awayColor }}
            />
            {awayLogo && (
              <Image
                src={awayLogo}
                alt={awayTeam.abbrev}
                width={22}
                height={22}
                unoptimized
                className="size-5.5 object-contain"
              />
            )}
            <span className="text-xs font-bold text-foreground">
              {awayTeam.abbrev}
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-lg font-extrabold tracking-tight text-foreground tabular-nums">
            <span>{awayTotalText}</span>
            <span className="text-xs font-normal text-muted-foreground">–</span>
            <span>{homeTotalText}</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-foreground">
              {homeTeam.abbrev}
            </span>
            {homeLogo && (
              <Image
                src={homeLogo}
                alt={homeTeam.abbrev}
                width={22}
                height={22}
                unoptimized
                className="size-5.5 object-contain"
              />
            )}
            <span
              className="size-2.5 rounded-full"
              style={{ backgroundColor: homeColor }}
            />
          </div>
        </div>
      </CardHeader>

      <Separator />

      <CardContent className="space-y-2.5 pt-4">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`Cumulative ${metric} game flow for ${awayTeam.abbrev} at ${homeTeam.abbrev}`}
          className="h-auto w-full select-none"
        >
          {/* Horizontal gridlines + Y-axis labels */}
          {yTicks.map((t, idx) => {
            const y = yFor(t);
            return (
              <g key={idx}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity={idx === 0 ? 0.22 : 0.08}
                  strokeWidth="1"
                />
                <text
                  x={padL - 7}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-muted-foreground text-[9.5px] font-medium tabular-nums"
                >
                  {metric === "xg" ? t.toFixed(2) : Math.round(t)}
                </text>
              </g>
            );
          })}

          {/* Period dividers */}
          {periodMarks.map((pm) => {
            const x = xFor(pm.min);
            return (
              <g key={pm.min}>
                <line
                  x1={x}
                  y1={padT}
                  x2={x}
                  y2={height - padB}
                  stroke="currentColor"
                  strokeOpacity="0.16"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <text
                  x={x}
                  y={height - 8}
                  textAnchor="middle"
                  className="fill-muted-foreground text-[9.5px] font-semibold"
                >
                  {pm.label}
                </text>
              </g>
            );
          })}

          {/* Start & end clock ticks */}
          <text
            x={padL}
            y={height - 8}
            textAnchor="start"
            className="fill-muted-foreground text-[9.5px] tabular-nums"
          >
            0:00
          </text>
          <text
            x={width - padR}
            y={height - 8}
            textAnchor="end"
            className="fill-muted-foreground text-[9.5px] tabular-nums"
          >
            {maxMinute}:00
          </text>

          {/* Step-line cumulative curves */}
          <path
            d={awayPath}
            fill="none"
            stroke={awayColor}
            strokeWidth="2.4"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <path
            d={homePath}
            fill="none"
            stroke={homeColor}
            strokeWidth="2.4"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {/* Subtle shot dots along each curve */}
          {points.slice(1).map((pt, idx) => {
            if (pt.isGoal || !pt.teamSide) return null;
            const isAway = pt.teamSide === "away";
            return (
              <circle
                key={idx}
                cx={xFor(pt.minute)}
                cy={yFor(isAway ? pickAway(pt) : pickHome(pt))}
                r="2.2"
                fill={isAway ? awayColor : homeColor}
                fillOpacity="0.85"
              />
            );
          })}

          {/* Goal markers with team logo badges right on the curve */}
          {goals.map((g) => {
            const cx = xFor(g.minute);
            const cy = yFor(g.yVal);
            const logo = g.isAway ? awayLogo : homeLogo;
            const color = g.isAway ? awayColor : homeColor;
            const isHovered = hoveredGoalId === g.eventId;

            return (
              <g
                key={g.eventId}
                onMouseEnter={() => setHoveredGoalId(g.eventId)}
                onMouseLeave={() => setHoveredGoalId(null)}
                className="cursor-pointer"
              >
                <title>
                  {`${g.isAway ? awayTeam.abbrev : homeTeam.abbrev} Goal — ${g.scorer} (${g.time} P${g.period}, ${g.shotXg.toFixed(2)} xG)`}
                </title>
                <circle
                  cx={cx}
                  cy={cy}
                  r={isHovered ? 13 : 11}
                  className="fill-card"
                  stroke={color}
                  strokeWidth={isHovered ? 2.2 : 1.6}
                />
                {logo ? (
                  <image
                    href={logo}
                    x={cx - 8.5}
                    y={cy - 8.5}
                    width="17"
                    height="17"
                    preserveAspectRatio="xMidYMid meet"
                  />
                ) : (
                  <circle cx={cx} cy={cy} r="4.5" fill={color} />
                )}
              </g>
            );
          })}
        </svg>

        {goals.length > 0 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Goals on the chart">
            {goals.map(g => (
              <button key={g.eventId} type="button" aria-pressed={hoveredGoalId === g.eventId}
                className="rounded-lg border px-2 py-1.5 text-xs hover:bg-muted aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                onClick={() => setHoveredGoalId(hoveredGoalId === g.eventId ? null : g.eventId)}>
                P{g.period} {g.time} · {g.scorer}
              </button>
            ))}
          </div>
        )}
        {/* Interactive Goal Detail / Model Footnote */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[0.6875rem] text-muted-foreground">
          {hoveredGoal ? (
            <span className="font-semibold text-foreground tabular-nums">
              {hoveredGoal.isAway ? awayTeam.abbrev : homeTeam.abbrev} Goal:{" "}
              {hoveredGoal.scorer} • P{hoveredGoal.period} {hoveredGoal.time}
              {hoveredGoal.shotType
                ? ` • ${hoveredGoal.shotType.replaceAll("-", " ")}`
                : ""}{" "}
              • {hoveredGoal.shotXg.toFixed(2)} xG
            </span>
          ) : (
            <span>
              {metric === "xg"
                ? "Expected Goals (xGF) estimated from NHL play-by-play shot distance, angle, shot type, rebounds, and strength state."
                : "Select a goal for scorer and shot xG details."}
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
