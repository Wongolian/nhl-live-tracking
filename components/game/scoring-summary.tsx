"use client";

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
import { getTeamBarColor, getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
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

function formatShotLabel(raw?: string): string {
  if (!raw) return "—";
  return raw
    .replaceAll("-", " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function getScoreBadgeText(
  g: NhlGoal,
  awayAbbrev?: string,
  homeAbbrev?: string
): string {
  const away = g.awayScore ?? 0;
  const home = g.homeScore ?? 0;
  if (away === home) return `${away}-${home} TIE`;
  const leading =
    (typeof g.leadingTeamAbbrev === "string"
      ? g.leadingTeamAbbrev
      : g.leadingTeamAbbrev?.default) ??
    (away > home ? awayAbbrev : homeAbbrev) ??
    "";
  const high = Math.max(away, home);
  const low = Math.min(away, home);
  return leading ? `${high}-${low} ${leading}` : `${away}-${home}`;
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
  const periods: NhlScoringPeriodBlock[] =
    landing?.summary?.scoring && landing.summary.scoring.length > 0
      ? landing.summary.scoring
      : groupFallbackGoals(fallbackGoals);

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-2 pb-3">
        <CardTitle className="text-base font-bold">Scoring</CardTitle>
        <span className="text-xs font-medium text-muted-foreground">
          {awayTeam?.abbrev} @ {homeTeam?.abbrev}
        </span>
      </CardHeader>

      <Separator />

      <CardContent className="space-y-5 pt-4">
        {periods.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted-foreground">
            No goals scored yet.
          </p>
        ) : (
          periods.map((block, idx) => {
            const heading = getPeriodHeading(block, idx);
            const goals = block.goals ?? [];

            return (
              <div key={`${heading}-${idx}`} className="space-y-2.5">
                <div className="flex items-center justify-between border-b border-border/70 pb-1.5">
                  <h4 className="text-xs font-bold tracking-tight text-foreground">
                    {heading}
                  </h4>
                  <span className="text-[0.6875rem] font-medium tabular-nums text-muted-foreground">
                    {goals.length} {goals.length === 1 ? "goal" : "goals"}
                  </span>
                </div>

                {goals.length === 0 ? (
                  <p className="py-2 text-xs text-muted-foreground">
                    No goals in this period.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {goals.map((g, gIdx) => {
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
                        g.goalsToDate != null ? ` (${g.goalsToDate})` : "";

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

                      const scoreText = getScoreBadgeText(
                        g,
                        awayTeam?.abbrev,
                        homeTeam?.abbrev
                      );

                      return (
                        <div
                          key={g.eventId ?? `${heading}-${gIdx}`}
                          style={{ borderLeftColor: brandColor }}
                          className="rounded-xl border border-border border-l-4 bg-card p-3"
                        >
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          {/* Left: Scorer + assists */}
                          <div className="flex min-w-0 flex-1 items-center gap-3">
                            <Avatar
                              className="size-14 shrink-0 border-2"
                              style={{
                                borderColor: `${brandColor}77`,
                                backgroundColor: `${brandColor}1a`,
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

                              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                <span
                                  aria-hidden="true"
                                  className="size-2 shrink-0 rounded-full"
                                  style={{ backgroundColor: brandColor }}
                                />
                                <span className="truncate">
                                  {assistsList.length > 0
                                    ? assistsList.join(", ")
                                    : "Unassisted"}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Right: NHL.com Score / Time / Shot stat tiles + circular Play button */}
                          <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
                            <div className="grid flex-1 grid-cols-3 gap-1.5 sm:flex-none">
                              <div className="rounded-lg bg-muted/65 px-2.5 py-1.5 text-center sm:min-w-19.5">
                                <div className="text-xs font-bold tabular-nums text-foreground">
                                  {scoreText}
                                </div>
                                <div className="text-[0.625rem] text-muted-foreground">
                                  Score
                                </div>
                              </div>

                              <div className="rounded-lg bg-muted/65 px-2.5 py-1.5 text-center sm:min-w-16.5">
                                <div className="text-xs font-bold tabular-nums text-foreground">
                                  {g.timeInPeriod ?? "—"}
                                </div>
                                <div className="text-[0.625rem] text-muted-foreground">
                                  Time
                                </div>
                              </div>

                              <div className="rounded-lg bg-muted/65 px-2.5 py-1.5 text-center sm:min-w-17">
                                <div className="truncate text-xs font-bold text-foreground">
                                  {formatShotLabel(g.shotType)}
                                </div>
                                <div className="text-[0.625rem] text-muted-foreground">
                                  Shot
                                </div>
                              </div>
                            </div>

                            <GoalClipDialog goal={g} variant="circle" />
                          </div>
                          </div>

                          <GoalSequenceVisualizer
                            gameId={gameId ?? landing?.id}
                            goal={g}
                            playByPlay={playByPlay}
                            shifts={shifts}
                          />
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
