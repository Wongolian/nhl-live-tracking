"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { formatPeriodLabel } from "@/lib/gameStatus";
import { getGoalScorerName, getGoalTeamAbbrev } from "@/lib/game-helpers";
import type {
  NhlGoal,
  NhlLandingResponse,
  NhlPlayByPlayResponse,
  NhlScoringPeriodBlock,
  NhlShiftEntry,
  NhlTeamSummary,
} from "@/lib/nhl";
import {
  getDistinctTeamBarColors,
  getTeamBarColor,
  getTeamLogoUrl,
} from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";
import { GoalClipDialog } from "./goal-clip-dialog";

const GoalSequenceVisualizer = dynamic(
  () =>
    import("./goal-sequence-visualizer").then((m) => m.GoalSequenceVisualizer),
  {
    ssr: false,
    loading: () => <Skeleton className="h-64 w-full rounded-xl" />,
  }
);

function getPeriodHeading(
  periodBlock: NhlScoringPeriodBlock,
  fallbackIndex: number
): string {
  return formatPeriodLabel(
    periodBlock.periodDescriptor,
    fallbackIndex + 1,
    "long"
  );
}

function groupFallbackGoals(goals: NhlGoal[] = []): NhlScoringPeriodBlock[] {
  const map = new Map<string, NhlScoringPeriodBlock>();
  for (const g of goals) {
    const pType = g.periodDescriptor?.periodType;
    const pNum = g.periodDescriptor?.number ?? g.period ?? 1;
    const key =
      pType === "SO" ? "SO" : pType === "OT" ? `OT-${pNum}` : `P-${pNum}`;
    if (!map.has(key)) {
      map.set(key, {
        periodDescriptor: {
          number: pNum,
          periodType: pType ?? (pNum === 4 ? "OT" : pNum === 5 ? "SO" : "REG"),
        },
        goals: [],
      });
    }
    map.get(key)!.goals!.push(g);
  }
  return Array.from(map.values());
}

function formatShotLabel(raw?: string): string | null {
  if (!raw) return null;
  return raw
    .replaceAll("-", " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function getScoreDisplay(g: NhlGoal): string {
  const away = g.awayScore ?? 0;
  const home = g.homeScore ?? 0;
  return `${away}–${home}`;
}

interface ScoringSummaryProps {
  gameId?: string | number;
  landing?: NhlLandingResponse | null;
  fallbackGoals?: NhlGoal[];
  awayTeam?: NhlTeamSummary | null;
  homeTeam?: NhlTeamSummary | null;
  playByPlay?: NhlPlayByPlayResponse | null;
  shifts?: NhlShiftEntry[];
}

export function ScoringSummary({
  gameId,
  landing,
  fallbackGoals = [],
  awayTeam,
  homeTeam,
  playByPlay,
  shifts = [],
}: ScoringSummaryProps) {
  const isDark = useIsDarkTheme();
  const [openReplayKeys, setOpenReplayKeys] = useState<Record<string, boolean>>(
    {}
  );

  const [awayColor, homeColor] = getDistinctTeamBarColors(
    awayTeam?.abbrev,
    homeTeam?.abbrev,
    isDark
  );
  const periods: NhlScoringPeriodBlock[] =
    landing?.summary?.scoring && landing.summary.scoring.length > 0
      ? landing.summary.scoring
      : groupFallbackGoals(fallbackGoals);

  const totalGoals = periods.reduce(
    (sum, block) => sum + (block.goals?.length ?? 0),
    0
  );

  const toggleReplay = (key: string) => {
    setOpenReplayKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <Card className="overflow-hidden">
      <CardHeader
        className="flex-row items-center justify-between gap-2 pb-3"
        style={{
          backgroundImage: `linear-gradient(90deg, ${awayColor}22 0%, transparent 40%, transparent 60%, ${homeColor}22 100%)`,
        }}
      >
        <div className="flex items-center gap-2">
          <CardTitle className="text-base font-bold">Scoring</CardTitle>
          {totalGoals > 0 && (
            <Badge
              variant="secondary"
              className="h-5 px-1.5 text-[0.6875rem] tabular-nums"
            >
              {totalGoals}
            </Badge>
          )}
        </div>
        <span className="text-xs font-semibold text-muted-foreground">
          {awayTeam?.abbrev} @ {homeTeam?.abbrev}
        </span>
      </CardHeader>

      <Separator />

      <CardContent className="p-0">
        {periods.length === 0 ? (
          <p className="px-4 py-8 text-center text-xs text-muted-foreground">
            No goals scored yet.
          </p>
        ) : (
          periods.map((block, idx) => {
            const heading = getPeriodHeading(block, idx);
            const goals = block.goals ?? [];

            return (
              <div key={`${heading}-${idx}`}>
                <div className="flex items-center justify-between border-y border-border/60 bg-muted/25 px-4 py-2 first:border-t-0">
                  <h4 className="text-[0.6875rem] font-bold uppercase tracking-wider text-muted-foreground">
                    {heading}
                  </h4>
                  <span className="text-[0.6875rem] font-medium tabular-nums text-muted-foreground">
                    {goals.length} {goals.length === 1 ? "goal" : "goals"}
                  </span>
                </div>

                {goals.length === 0 ? (
                  <p className="px-4 py-3 text-xs text-muted-foreground">
                    No goals in this period.
                  </p>
                ) : (
                  <div className="divide-y divide-border/50">
                    {goals.map((g, gIdx) => {
                      const rowKey = String(g.eventId ?? `${heading}-${gIdx}`);
                      const isReplayOpen = Boolean(openReplayKeys[rowKey]);
                      const teamCode = getGoalTeamAbbrev(g);
                      const brandColor = getTeamBarColor(
                        teamCode,
                        isDark,
                        "#525252"
                      );

                      const fullScorerName =
                        g.firstName?.default && g.lastName?.default
                          ? `${g.firstName.default} ${g.lastName.default}`
                          : (getGoalScorerName(g) ?? "Goal");
                      const goalCount =
                        g.goalsToDate != null ? `(${g.goalsToDate})` : "";

                      const assistsList = (g.assists ?? [])
                        .map((a) => {
                          const label = a.name?.default ?? a.playerName?.default;
                          if (!label) return null;
                          return a.assistsToDate != null
                            ? `${label} (${a.assistsToDate})`
                            : label;
                        })
                        .filter((v): v is string => Boolean(v));

                      const headshot = g.headshot ?? g.playerHeadshot ?? "";
                      const logo =
                        getTeamLogoUrl(teamCode, isDark ? "dark" : "light") ||
                        (teamCode === awayTeam?.abbrev
                          ? awayTeam?.logo
                          : homeTeam?.logo);

                      const strengthTag =
                        g.strength && g.strength !== "ev"
                          ? g.strength.toUpperCase()
                          : g.goalModifier === "empty-net"
                            ? "EN"
                            : null;

                      const shotLabel = formatShotLabel(g.shotType);
                      const scoreText = getScoreDisplay(g);

                      return (
                        <div
                          key={rowKey}
                          style={{
                            backgroundImage: `linear-gradient(90deg, ${brandColor}1e 0%, transparent 55%)`,
                          }}
                          className="px-4 py-3.5"
                        >
                          <div className="flex items-center gap-3">
                            {/* Time & Club column */}
                            <div className="w-12 shrink-0 text-left tabular-nums sm:w-14">
                              <div className="text-xs font-bold text-foreground sm:text-sm">
                                {g.timeInPeriod ?? "—"}
                              </div>
                              <div className="text-[0.6875rem] font-bold uppercase tracking-wider text-muted-foreground">
                                {teamCode || "NHL"}
                              </div>
                            </div>

                            {/* Player Headshot */}
                            <Avatar
                              className="size-12 shrink-0 border-2 sm:size-14"
                              style={{
                                borderColor: `${brandColor}88`,
                                backgroundColor: `${brandColor}1f`,
                              }}
                            >
                              <AvatarImage
                                src={headshot || logo}
                                alt={fullScorerName}
                                className={
                                  headshot
                                    ? "object-cover"
                                    : "object-contain p-1.5"
                                }
                              />
                              <AvatarFallback>{teamCode}</AvatarFallback>
                            </Avatar>

                            {/* Scorer, Assists, Shot Type */}
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {g.playerId ? (
                                  <Link
                                    href={`/player/${g.playerId}`}
                                    className="truncate text-sm font-bold tracking-tight text-foreground hover:text-primary hover:underline sm:text-base"
                                  >
                                    {fullScorerName}
                                  </Link>
                                ) : (
                                  <span className="truncate text-sm font-bold tracking-tight text-foreground sm:text-base">
                                    {fullScorerName}
                                  </span>
                                )}
                                {goalCount && (
                                  <span className="text-xs font-medium tabular-nums text-muted-foreground">
                                    {goalCount}
                                  </span>
                                )}
                                {strengthTag && (
                                  <Badge
                                    variant={
                                      strengthTag === "PPG" ||
                                      strengthTag === "PP"
                                        ? "live-solid"
                                        : "warning"
                                    }
                                    className="px-1.5 py-0 text-[0.625rem]"
                                  >
                                    {strengthTag}
                                  </Badge>
                                )}
                              </div>

                              <p className="truncate text-xs text-muted-foreground">
                                {assistsList.length > 0
                                  ? assistsList.join(", ")
                                  : "Unassisted"}
                                {shotLabel ? ` · ${shotLabel}` : ""}
                              </p>
                            </div>

                            {/* Score + Inline 2D Toggle + Video Clip Trigger */}
                            <div className="flex shrink-0 items-center gap-2">
                              <span
                                style={{
                                  borderColor: `${brandColor}55`,
                                  backgroundColor: `${brandColor}1c`,
                                }}
                                className="rounded-md border px-2 py-0.5 text-sm font-extrabold tracking-tight tabular-nums text-foreground sm:text-base"
                              >
                                {scoreText}
                              </span>

                              <button
                                type="button"
                                aria-pressed={isReplayOpen}
                                aria-label="Toggle 2D goal replay"
                                onClick={() => toggleReplay(rowKey)}
                                className={cn(
                                  "inline-flex h-9 cursor-pointer items-center justify-center rounded-full border px-3 text-[0.6875rem] font-extrabold tracking-tight transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                  isReplayOpen
                                    ? "border-primary bg-primary text-primary-foreground"
                                    : "border-border bg-background/80 text-foreground hover:border-primary/60 hover:text-primary"
                                )}
                              >
                                2D
                              </button>

                              <GoalClipDialog goal={g} variant="circle" />
                            </div>
                          </div>

                          {isReplayOpen && (
                            <div className="mt-3">
                              <GoalSequenceVisualizer
                                gameId={gameId ?? landing?.id}
                                goal={g}
                                playByPlay={playByPlay}
                                shifts={shifts}
                                controlledExpanded={isReplayOpen}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
