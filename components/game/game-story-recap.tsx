"use client";

import Link from "next/link";
import { Film, Sparkles, Star, Tv } from "lucide-react";
import useSWR from "swr";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { TeamLogoBadge } from "@/components/ui/team-logo-badge";
import { gameStoryKey } from "@/lib/cacheKeys";
import { jsonFetcher } from "@/lib/fetcher";
import { formatGaa, formatSavePct } from "@/lib/formatters";
import {
  getGoalScorerName,
  getGoalTeamAbbrev,
} from "@/lib/game-helpers";
import { formatPeriodLabel, isGameFinished } from "@/lib/gameStatus";
import type {
  NhlGameStoryResponse,
  NhlGoal,
  NhlLocalizedString,
  NhlTeamSummary,
  NhlThreeStar,
} from "@/lib/nhl";
import { getDistinctTeamBarColors } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";
import { GoalClipDialog } from "./goal-clip-dialog";

function localizedText(val?: NhlLocalizedString | string | null): string {
  if (!val) return "";
  if (typeof val === "string") return val;
  return val.default ?? "";
}

function threeStarName(star: NhlThreeStar): string {
  return localizedText(star.name) || `Player #${star.playerId}`;
}

function statNumber(val: number | string | undefined): number {
  if (typeof val === "number") return val;
  if (typeof val === "string") {
    const parsed = Number.parseFloat(val);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

const STORY_STAT_LABELS: Record<string, string> = {
  sog: "Shots on Goal",
  faceoffWinningPctg: "Faceoff %",
  powerPlay: "Power Play",
  powerPlayPctg: "Power Play %",
  pim: "Penalty Minutes",
  hits: "Hits",
  blockedShots: "Blocked Shots",
  giveaways: "Giveaways",
  takeaways: "Takeaways",
};

export function GameStoryRecap({
  gameId,
  awayTeam,
  homeTeam,
}: {
  gameId: string;
  awayTeam?: NhlTeamSummary;
  homeTeam?: NhlTeamSummary;
}) {
  const isDark = useIsDarkTheme();
  const { data: story, isLoading, error } = useSWR<NhlGameStoryResponse>(
    gameId ? gameStoryKey(gameId) : null,
    jsonFetcher,
    {
      revalidateOnFocus: false,
      dedupingInterval: 30000,
    }
  );

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full rounded-2xl" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    );
  }

  if (error || !story) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          WSC Game Story recap is not available for this game yet.
        </CardContent>
      </Card>
    );
  }

  const awayAbbrev = story.awayTeam?.abbrev ?? awayTeam?.abbrev ?? "AWAY";
  const homeAbbrev = story.homeTeam?.abbrev ?? homeTeam?.abbrev ?? "HOME";
  const [awayColor, homeColor] = getDistinctTeamBarColors(
    awayAbbrev,
    homeAbbrev,
    isDark
  );

  const threeMinRecapId =
    story.threeMinRecap ?? story.summary?.gameVideo?.threeMinRecap ?? null;
  const condensedGameId =
    story.condensedGame ?? story.summary?.gameVideo?.condensedGame ?? null;

  const scoringPeriods = story.summary?.scoring ?? [];
  const threeStars = story.summary?.threeStars ?? [];
  const teamStats = story.summary?.teamGameStats ?? [];
  const venueLabel = localizedText(story.venue);

  const gwgGoal = isGameFinished(story.gameState)
    ? (() => {
        const awayScore = story.awayTeam?.score ?? 0;
        const homeScore = story.homeTeam?.score ?? 0;
        if (awayScore === homeScore) return null;
        const winner = awayScore > homeScore ? awayAbbrev : homeAbbrev;
        const target = Math.min(awayScore, homeScore) + 1;
        for (const period of scoringPeriods) {
          for (const g of period.goals ?? []) {
            const gTeam = getGoalTeamAbbrev(g);
            if (gTeam !== winner) continue;
            const winScore = winner === awayAbbrev ? g.awayScore : g.homeScore;
            if (winScore === target) return g;
          }
        }
        return null;
      })()
    : null;

  // Flatten chronological scoring plays while tracking lead state
  let prevDiff = 0;
  const timelineGoals: {
    goal: NhlGoal;
    periodLabel: string;
    teamAbbrev: string;
    isTying: boolean;
    isGoAhead: boolean;
    isGwg: boolean;
  }[] = [];

  for (const period of scoringPeriods) {
    const periodLabel = formatPeriodLabel(period.periodDescriptor, 1, "short");
    for (const goal of period.goals ?? []) {
      const aScore = goal.awayScore ?? 0;
      const hScore = goal.homeScore ?? 0;
      const diff = aScore - hScore;
      const isTying = diff === 0 && (aScore > 0 || hScore > 0);
      const isGoAhead =
        (prevDiff === 0 && diff !== 0) ||
        (prevDiff < 0 && diff > 0) ||
        (prevDiff > 0 && diff < 0);
      prevDiff = diff;
      const teamAbbrev = getGoalTeamAbbrev(goal) ?? "";
      timelineGoals.push({
        goal,
        periodLabel,
        teamAbbrev,
        isTying,
        isGoAhead,
        isGwg: gwgGoal != null && goal === gwgGoal,
      });
    }
  }

  return (
    <div className="space-y-5">
      {/* Broadcast Story Header + Official Video Recaps */}
      <Card className="overflow-hidden">
        <div className="flex h-1 w-full">
          <div className="w-1/2" style={{ backgroundColor: awayColor }} />
          <div className="w-1/2" style={{ backgroundColor: homeColor }} />
        </div>
        <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-primary" />
              <CardTitle>WSC Game Story &amp; Video Recap</CardTitle>
            </div>
            <CardDescription className="mt-1">
              {story.story?.headline ||
                `${awayAbbrev} ${story.awayTeam?.score ?? 0} – ${story.homeTeam?.score ?? 0} ${homeAbbrev}${venueLabel ? ` • ${venueLabel}` : ""}`}
            </CardDescription>
          </div>

          {(threeMinRecapId || condensedGameId) && (
            <div className="flex flex-wrap items-center gap-2">
              {threeMinRecapId && (
                <div className="flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-2.5 py-1.5 text-xs font-semibold">
                  <Film className="size-3.5 text-primary" />
                  <span>3-Min Recap</span>
                  <GoalClipDialog
                    goal={{
                      highlightClip: threeMinRecapId,
                      name: { default: `${awayAbbrev} @ ${homeAbbrev} — 3-Minute Recap` },
                      teamAbbrev: homeAbbrev,
                    }}
                  />
                </div>
              )}
              {condensedGameId && (
                <div className="flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-2.5 py-1.5 text-xs font-semibold">
                  <Tv className="size-3.5 text-primary" />
                  <span>Condensed Game</span>
                  <GoalClipDialog
                    goal={{
                      highlightClip: condensedGameId,
                      name: { default: `${awayAbbrev} @ ${homeAbbrev} — Condensed Game` },
                      teamAbbrev: homeAbbrev,
                    }}
                  />
                </div>
              )}
            </div>
          )}
        </CardHeader>

        {story.story?.summary && (
          <>
            <Separator />
            <CardContent className="pt-4 text-sm leading-relaxed text-muted-foreground">
              {story.story.summary}
            </CardContent>
          </>
        )}
      </Card>

      {/* Chronological Scoring Story Timeline */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-base">Scoring Narrative</CardTitle>
            <Badge variant="secondary" className="tabular-nums">
              {timelineGoals.length} {timelineGoals.length === 1 ? "goal" : "goals"}
            </Badge>
          </div>
          <CardDescription>
            Chronological goal-by-goal story with lead changes, strength tags, and video highlights.
          </CardDescription>
        </CardHeader>
        <Separator />
        <CardContent className="divide-y divide-border/70 p-0">
          {timelineGoals.length === 0 ? (
            <p className="py-10 text-center text-xs text-muted-foreground">
              No goals recorded in this game story.
            </p>
          ) : (
            timelineGoals.map((entry, idx) => {
              const { goal, periodLabel, teamAbbrev, isTying, isGoAhead, isGwg } =
                entry;
              const isAway = teamAbbrev === awayAbbrev;
              const accent = isAway ? awayColor : homeColor;
              const scorerName = getGoalScorerName(goal) ?? "Scorer";
              const headshot = goal.headshot ?? goal.playerHeadshot;
              const strength =
                goal.strength && goal.strength !== "ev"
                  ? goal.strength.toUpperCase()
                  : null;
              const assists = (goal.assists ?? [])
                .map((a) => {
                  const n = localizedText(a.name);
                  return a.assistsToDate != null ? `${n} (${a.assistsToDate})` : n;
                })
                .filter(Boolean);

              return (
                <div
                  key={`${goal.eventId ?? idx}-${goal.timeInPeriod ?? idx}`}
                  style={{ borderLeftColor: accent }}
                  className="flex flex-wrap items-center justify-between gap-3 border-l-3 px-4 py-3.5"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3.5">
                    <Avatar
                      className="size-12 shrink-0 border-2"
                      style={{ borderColor: accent }}
                    >
                      <AvatarImage
                        src={headshot}
                        alt={scorerName}
                        className="object-cover"
                      />
                      <AvatarFallback>{teamAbbrev || "NHL"}</AvatarFallback>
                    </Avatar>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {teamAbbrev && (
                          <TeamLogoBadge abbrev={teamAbbrev} size="xs" />
                        )}
                        {goal.playerId ? (
                          <Link
                            href={`/player/${goal.playerId}`}
                            className="text-sm font-bold text-foreground hover:text-primary"
                          >
                            {scorerName}
                          </Link>
                        ) : (
                          <span className="text-sm font-bold text-foreground">
                            {scorerName}
                          </span>
                        )}
                        {goal.goalsToDate != null && (
                          <span className="text-xs text-muted-foreground tabular-nums">
                            ({goal.goalsToDate})
                          </span>
                        )}
                        {strength && (
                          <Badge variant="warning" className="px-1.5 py-0 text-[0.625rem]">
                            {strength}
                          </Badge>
                        )}
                        {isGwg && (
                          <Badge variant="default" className="px-1.5 py-0 text-[0.625rem]">
                            GWG
                          </Badge>
                        )}
                        {isGoAhead && !isGwg && (
                          <Badge variant="secondary" className="px-1.5 py-0 text-[0.625rem]">
                            Lead Change
                          </Badge>
                        )}
                        {isTying && (
                          <Badge variant="outline" className="px-1.5 py-0 text-[0.625rem]">
                            Game-Tying
                          </Badge>
                        )}
                      </div>

                      <div className="text-xs text-muted-foreground">
                        <span>
                          {periodLabel} • {goal.timeInPeriod ?? "—"}
                        </span>
                        {goal.shotType && (
                          <span> • {goal.shotType.replaceAll("-", " ")} shot</span>
                        )}
                        {assists.length > 0 && (
                          <span> • Assists: {assists.join(", ")}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5">
                    {goal.awayScore != null && goal.homeScore != null && (
                      <Badge variant="outline" className="font-bold tabular-nums">
                        {awayAbbrev} {goal.awayScore}–{goal.homeScore} {homeAbbrev}
                      </Badge>
                    )}
                    <GoalClipDialog goal={goal} variant="circle" />
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* Three Stars + Key Team Stat Swings */}
      {(threeStars.length > 0 || teamStats.length > 0) && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {threeStars.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                  <Star className="size-4 fill-amber-400 text-amber-500" />
                  <CardTitle className="text-base">Three Stars</CardTitle>
                </div>
              </CardHeader>
              <Separator />
              <CardContent className="divide-y divide-border/70 p-0">
                {threeStars.map((star) => {
                  const name = threeStarName(star);
                  const isGoalie = star.position === "G";
                  const line = isGoalie
                    ? [
                        star.savePctg != null ? `${formatSavePct(star.savePctg)} SV%` : null,
                        star.goalsAgainstAverage != null
                          ? `${formatGaa(star.goalsAgainstAverage)} GAA`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" • ")
                    : `${star.goals ?? 0}G, ${star.assists ?? 0}A (${star.points ?? 0}P)`;

                  return (
                    <Link
                      key={star.playerId}
                      href={`/player/${star.playerId}`}
                      className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/40"
                    >
                      <Badge variant="secondary" className="w-7 justify-center tabular-nums">
                        #{star.star}
                      </Badge>
                      <Avatar className="size-12 shrink-0 border border-border">
                        <AvatarImage src={star.headshot} alt={name} className="object-cover" />
                        <AvatarFallback>{star.teamAbbrev}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-bold text-foreground">
                          {name}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {star.teamAbbrev} • {line}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </CardContent>
            </Card>
          )}

          {teamStats.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Team Stat Swings</CardTitle>
              </CardHeader>
              <Separator />
              <CardContent className="space-y-3 pt-4">
                {teamStats.slice(0, 7).map((row) => {
                  const label = STORY_STAT_LABELS[row.category] ?? row.category;
                  const aNum = statNumber(row.awayValue);
                  const hNum = statNumber(row.homeValue);
                  const total = aNum + hNum;
                  const awayPct = total > 0 ? (aNum / total) * 100 : 50;
                  return (
                    <div key={row.category} className="space-y-1">
                      <div className="flex items-center justify-between text-xs tabular-nums">
                        <span className="font-bold text-foreground">
                          {row.awayValue}
                        </span>
                        <span className="font-medium text-muted-foreground">
                          {label}
                        </span>
                        <span className="font-bold text-foreground">
                          {row.homeValue}
                        </span>
                      </div>
                      <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn("h-full transition-all")}
                          style={{
                            width: `${awayPct}%`,
                            backgroundColor: awayColor,
                          }}
                        />
                        <div
                          className="h-full flex-1"
                          style={{ backgroundColor: homeColor }}
                        />
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
