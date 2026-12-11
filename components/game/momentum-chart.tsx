"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { parseToiSeconds } from "@/lib/formatters";
import type { NhlPlayByPlayResponse } from "@/lib/nhl";
import { getTeamBarColor } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";

interface TimelinePoint {
  minute: number;
  awaySog: number;
  homeSog: number;
  awayAtt: number;
  homeAtt: number;
}

interface GoalMarker {
  eventId: number;
  minute: number;
  isAway: boolean;
  yVal: number;
  label: string;
}

const SHOT_ATTEMPT_TYPES = new Set([
  "goal",
  "shot-on-goal",
  "missed-shot",
  "blocked-shot",
]);

export function MomentumChart({
  playByPlay,
}: {
  playByPlay: NhlPlayByPlayResponse;
}) {
  const isDark = useIsDarkTheme();
  const [metric, setMetric] = useState<"sog" | "attempts">("sog");

  const awayTeam = playByPlay.awayTeam;
  const homeTeam = playByPlay.homeTeam;
  const awayColor = getTeamBarColor(awayTeam.abbrev, isDark, "#3b82f6");
  const homeColor = getTeamBarColor(homeTeam.abbrev, isDark, "#ef4444");

  const { points, goals, maxMinute, maxY } = useMemo(() => {
    const pts: TimelinePoint[] = [
      { minute: 0, awaySog: 0, homeSog: 0, awayAtt: 0, homeAtt: 0 },
    ];
    const goalMarkers: GoalMarker[] = [];

    let awaySog = 0;
    let homeSog = 0;
    let awayAtt = 0;
    let homeAtt = 0;
    let maxMin = 60;

    for (const play of playByPlay.plays ?? []) {
      if (play.periodDescriptor?.periodType === "SO") continue;
      if (!SHOT_ATTEMPT_TYPES.has(play.typeDescKey)) continue;

      const periodNum = play.periodDescriptor?.number ?? 1;
      const elapsedSec = parseToiSeconds(play.timeInPeriod);
      const minute = (periodNum - 1) * 20 + elapsedSec / 60;
      if (minute > maxMin) maxMin = Math.ceil(minute / 5) * 5;

      const isAway = play.details?.eventOwnerTeamId === awayTeam.id;
      const isHome = play.details?.eventOwnerTeamId === homeTeam.id;
      if (!isAway && !isHome) continue;

      if (isAway) awayAtt += 1;
      else homeAtt += 1;

      if (play.typeDescKey === "goal" || play.typeDescKey === "shot-on-goal") {
        if (isAway) awaySog += 1;
        else homeSog += 1;
      }

      pts.push({ minute, awaySog, homeSog, awayAtt, homeAtt });

      if (play.typeDescKey === "goal") {
        goalMarkers.push({
          eventId: play.eventId,
          minute,
          isAway,
          yVal:
            metric === "sog"
              ? isAway
                ? awaySog
                : homeSog
              : isAway
                ? awayAtt
                : homeAtt,
          label: `${isAway ? awayTeam.abbrev : homeTeam.abbrev} goal (${play.timeInPeriod} P${periodNum})`,
        });
      }
    }

    const last = pts[pts.length - 1];
    const peak =
      metric === "sog"
        ? Math.max(last.awaySog, last.homeSog, 5)
        : Math.max(last.awayAtt, last.homeAtt, 10);

    return {
      points: pts,
      goals: goalMarkers,
      maxMinute: maxMin,
      maxY: Math.ceil(peak / 5) * 5,
    };
  }, [playByPlay.plays, awayTeam.id, awayTeam.abbrev, homeTeam.id, homeTeam.abbrev, metric]);

  if (points.length <= 1) return null;

  const width = 640;
  const height = 210;
  const padL = 34;
  const padR = 16;
  const padT = 14;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const xFor = (min: number) => padL + (min / maxMinute) * plotW;
  const yFor = (val: number) => padT + plotH - (val / maxY) * plotH;

  const awayPath = points
    .map((p, i) => {
      const y = yFor(metric === "sog" ? p.awaySog : p.awayAtt);
      return `${i === 0 ? "M" : "L"} ${xFor(p.minute).toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");

  const homePath = points
    .map((p, i) => {
      const y = yFor(metric === "sog" ? p.homeSog : p.homeAtt);
      return `${i === 0 ? "M" : "L"} ${xFor(p.minute).toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");

  const lastPoint = points[points.length - 1];
  const yTicks = [0, Math.round(maxY / 2), maxY];
  const periodMarks = [
    { min: 20, label: "End 1st" },
    { min: 40, label: "End 2nd" },
    ...(maxMinute > 60 ? [{ min: 60, label: "OT" }] : []),
  ];

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 pb-3">
        <div>
          <CardTitle className="text-sm font-bold">
            Game flow &amp; shot momentum
          </CardTitle>
          <CardDescription className="mt-0.5">
            Cumulative{" "}
            {metric === "sog" ? "shots on goal" : "total shot attempts (Corsi)"}{" "}
            with goal markers
          </CardDescription>
        </div>

        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="xs"
            variant={metric === "sog" ? "default" : "outline"}
            onClick={() => setMetric("sog")}
          >
            Shots on Goal
          </Button>
          <Button
            type="button"
            size="xs"
            variant={metric === "attempts" ? "default" : "outline"}
            onClick={() => setMetric("attempts")}
          >
            All Attempts
          </Button>
        </div>
      </CardHeader>

      <Separator />

      <CardContent className="space-y-3 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: awayColor }}
              />
              {awayTeam.abbrev}:{" "}
              {metric === "sog" ? lastPoint.awaySog : lastPoint.awayAtt}
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: homeColor }}
              />
              {homeTeam.abbrev}:{" "}
              {metric === "sog" ? lastPoint.homeSog : lastPoint.homeAtt}
            </span>
          </div>
          <span className="text-[11px] text-muted-foreground">
            Ringed dots = Goals
          </span>
        </div>

        <div className="w-full overflow-hidden rounded-xl border border-border bg-muted/20 p-2">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label="Cumulative shot momentum chart"
            className="h-auto w-full select-none"
          >
            {/* Horizontal gridlines */}
            {yTicks.map((tick) => {
              const y = yFor(tick);
              return (
                <g key={tick}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={width - padR}
                    y2={y}
                    className="stroke-border"
                    strokeDasharray={tick === 0 ? undefined : "3 3"}
                    strokeWidth="1"
                  />
                  <text
                    x={padL - 6}
                    y={y + 3}
                    textAnchor="end"
                    className="fill-muted-foreground text-[10px] tabular-nums"
                  >
                    {tick}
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
                    className="stroke-border"
                    strokeDasharray="4 4"
                    strokeWidth="1"
                  />
                  <text
                    x={x}
                    y={height - 8}
                    textAnchor="middle"
                    className="fill-muted-foreground text-[10px]"
                  >
                    {pm.label}
                  </text>
                </g>
              );
            })}

            <text
              x={padL}
              y={height - 8}
              textAnchor="start"
              className="fill-muted-foreground text-[10px]"
            >
              0:00
            </text>
            <text
              x={width - padR}
              y={height - 8}
              textAnchor="end"
              className="fill-muted-foreground text-[10px]"
            >
              {maxMinute}:00
            </text>

            {/* Away & Home cumulative curves */}
            <path
              d={awayPath}
              fill="none"
              stroke={awayColor}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={homePath}
              fill="none"
              stroke={homeColor}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Goal markers */}
            {goals.map((g) => (
              <g key={g.eventId}>
                <title>{g.label}</title>
                <circle
                  cx={xFor(g.minute)}
                  cy={yFor(g.yVal)}
                  r="5"
                  fill={g.isAway ? awayColor : homeColor}
                  stroke="#ffffff"
                  strokeWidth="2"
                />
              </g>
            ))}
          </svg>
        </div>
      </CardContent>
    </Card>
  );
}
