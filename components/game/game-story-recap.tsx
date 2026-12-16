"use client";

import { useState } from "react";
import Link from "next/link";
import { Film, Play, Sparkles, Star, Tv } from "lucide-react";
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
import { SegmentedControl } from "@/components/ui/segmented-control";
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
  NhlLandingResponse,
  NhlLocalizedString,
  NhlRightRailResponse,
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

const BRIGHTCOVE_ACCOUNT = "6415718365001";
const BRIGHTCOVE_PLAYER = "EXtG1xJ7H_default";

function statNumber(category: string, val: number | string | undefined): number {
  let n = 0;
  if (typeof val === "number") {
    n = Number.isFinite(val) ? val : 0;
  } else if (typeof val === "string") {
    const parsed = Number.parseFloat(val);
    n = Number.isNaN(parsed) ? 0 : parsed;
  }
  if (
    (category === "faceoffWinningPctg" || category === "powerPlayPctg") &&
    n > 0 &&
    n <= 1
  ) {
    return n * 100;
  }
  return n;
}

function formatStoryStatValue(
  category: string,
  val: number | string | undefined
): string {
  if (val == null) return "0";
  if (category === "faceoffWinningPctg" || category === "powerPlayPctg") {
    if (typeof val === "string" && val.trim().endsWith("%")) {
      return val.trim();
    }
    const n = typeof val === "number" ? val : Number.parseFloat(String(val));
    if (!Number.isFinite(n)) return "0.0%";
    const pct = n > 0 && n <= 1 ? n * 100 : n;
    return `${pct.toFixed(1)}%`;
  }
  return String(val);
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
  landing,
  rightRail,
}: {
  gameId: string;
  awayTeam?: NhlTeamSummary;
  homeTeam?: NhlTeamSummary;
  landing?: NhlLandingResponse | null;
  rightRail?: NhlRightRailResponse | null;
}) {
  const isDark = useIsDarkTheme();
  const [videoMode, setVideoMode] = useState<"recap" | "condensed">("recap");
  const [inlinePlayerOpen, setInlinePlayerOpen] = useState(false);

  const { data: story, isLoading } = useSWR<NhlGameStoryResponse>(
    gameId ? gameStoryKey(gameId) : null,
    jsonFetcher,
    {
      revalidateOnFocus: false,
      dedupingInterval: 30000,
    }
  );

  if (isLoading && !landing && !rightRail) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full rounded-2xl" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    );
  }

  const scoringPeriods =
    story?.summary?.scoring ?? landing?.summary?.scoring ?? [];
  const threeStars =
    story?.summary?.threeStars ?? landing?.summary?.threeStars ?? [];
  const teamStats =
    story?.summary?.teamGameStats ?? rightRail?.teamGameStats ?? [];

  const threeMinRecapId =
    rightRail?.gameVideo?.threeMinRecap ??
    story?.threeMinRecap ??
    story?.summary?.gameVideo?.threeMinRecap ??
    landing?.threeMinRecap ??
    null;
  const condensedGameId =
    rightRail?.gameVideo?.condensedGame ??
    story?.condensedGame ??
    story?.summary?.gameVideo?.condensedGame ??
    landing?.condensedGame ??
    null;

  if (
    !story &&
    scoringPeriods.length === 0 &&
    !threeMinRecapId &&
    !condensedGameId &&
    teamStats.length === 0
  ) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          Game story and video recaps aren&apos;t available for this game yet.
        </CardContent>
      </Card>
    );
  }

  const awayAbbrev =
    story?.awayTeam?.abbrev ??
    landing?.awayTeam?.abbrev ??
    awayTeam?.abbrev ??
    "AWAY";
  const homeAbbrev =
    story?.homeTeam?.abbrev ??
    landing?.homeTeam?.abbrev ??
    homeTeam?.abbrev ??
    "HOME";
  const awayScoreVal =
    story?.awayTeam?.score ?? landing?.awayTeam?.score ?? awayTeam?.score ?? 0;
  const homeScoreVal =
    story?.homeTeam?.score ?? landing?.homeTeam?.score ?? homeTeam?.score ?? 0;
  const [awayColor, homeColor] = getDistinctTeamBarColors(
    awayAbbrev,
    homeAbbrev,
    isDark
  );

  const venueLabel = localizedText(story?.venue ?? landing?.venue);
  const effectiveVideoMode =
    videoMode === "condensed" && condensedGameId
      ? "condensed"
      : threeMinRecapId
        ? "recap"
        : "condensed";
  const activeVideoRaw =
    effectiveVideoMode === "condensed" ? condensedGameId : threeMinRecapId;
  const activeVideoStr = activeVideoRaw != null ? String(activeVideoRaw).trim() : null;
  const isBrightcoveNumeric = Boolean(activeVideoStr && /^\d+$/.test(activeVideoStr));
  const activeVideoTitle =
    effectiveVideoMode === "condensed"
      ? `${awayAbbrev} @ ${homeAbbrev} — Condensed Game`
      : `${awayAbbrev} @ ${homeAbbrev} — 3-Minute Recap`;

  const gwgGoal = isGameFinished(story?.gameState ?? landing?.gameState)
    ? (() => {
        if (awayScoreVal === homeScoreVal) return null;
        const winner = awayScoreVal > homeScoreVal ? awayAbbrev : homeAbbrev;
        const target = Math.min(awayScoreVal, homeScoreVal) + 1;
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
      <Card
        className="relative overflow-hidden"
        style={
          isDark
            ? {
                backgroundImage: `linear-gradient(105deg, ${awayColor}1e 0%, transparent 45%, transparent 55%, ${homeColor}1e 100%)`,
              }
            : undefined
        }
      >
        {!isDark && (
          <>
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-1.5"
              style={{ backgroundColor: awayColor }}
            />
            <span
              aria-hidden="true"
              className="absolute inset-y-0 right-0 w-1.5"
              style={{ backgroundColor: homeColor }}
            />
          </>
        )}
        <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-primary" aria-hidden="true" />
              <CardTitle>Game Story &amp; Video Recap</CardTitle>
            </div>
            <CardDescription className="mt-1">
              {story?.story?.headline ||
                `${awayAbbrev} ${awayScoreVal} – ${homeScoreVal} ${homeAbbrev}${venueLabel ? ` • ${venueLabel}` : ""}`}
            </CardDescription>
          </div>

          {(threeMinRecapId || condensedGameId) && (
            <div className="flex flex-wrap items-center gap-2">
              {threeMinRecapId && condensedGameId ? (
                <SegmentedControl
                  ariaLabel="Select recap video"
                  value={effectiveVideoMode}
                  onValueChange={(next) => {
                    setVideoMode(next);
                    setInlinePlayerOpen(true);
                  }}
                  options={[
                    {
                      value: "recap",
                      label: (
                        <span className="inline-flex items-center gap-1.5">
                          <Film className="size-3.5" aria-hidden="true" />
                          <span>3-Min Recap</span>
                        </span>
                      ),
                    },
                    {
                      value: "condensed",
                      label: (
                        <span className="inline-flex items-center gap-1.5">
                          <Tv className="size-3.5" aria-hidden="true" />
                          <span>Condensed</span>
                        </span>
                      ),
                    },
                  ]}
                />
              ) : (
                <Badge variant="secondary" className="gap-1.5 px-2.5 py-1">
                  <Film className="size-3.5 text-primary" aria-hidden="true" />
                  <span>
                    {threeMinRecapId ? "3-Min Recap" : "Condensed Game"}
                  </span>
                </Badge>
              )}
            </div>
          )}
        </CardHeader>

        {activeVideoStr && (
          <>
            <Separator />
            <CardContent className="pt-4">
              {isBrightcoveNumeric ? (
                inlinePlayerOpen ? (
                  <div className="aspect-video w-full overflow-hidden rounded-xl border border-border bg-black">
                    <iframe
                      key={activeVideoStr}
                      src={`https://players.brightcove.net/${BRIGHTCOVE_ACCOUNT}/${BRIGHTCOVE_PLAYER}/index.html?videoId=${encodeURIComponent(
                        activeVideoStr
                      )}`}
                      title={activeVideoTitle}
                      className="size-full border-0"
                      allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setInlinePlayerOpen(true)}
                    className="group flex w-full cursor-pointer items-center justify-between gap-4 rounded-xl border border-border bg-muted/40 px-4 py-3.5 text-left transition-colors hover:border-primary/50 hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-border/80 bg-card text-foreground shadow-xs transition-transform group-hover:scale-105 dark:border-transparent dark:bg-primary dark:text-primary-foreground">
                        <Play className="size-4 translate-x-px fill-current" />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-foreground">
                          Watch {activeVideoTitle}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          Official NHL video highlight • Click to load player
                        </div>
                      </div>
                    </div>
                    <Badge variant="outline" className="shrink-0">
                      Play Video
                    </Badge>
                  </button>
                )
              ) : (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 px-4 py-3">
                  <span className="text-xs font-semibold text-foreground">
                    {activeVideoTitle}
                  </span>
                  <GoalClipDialog
                    goal={{
                      highlightClip: activeVideoStr,
                      name: { default: activeVideoTitle },
                      teamAbbrev: homeAbbrev,
                    }}
                  />
                </div>
              )}
            </CardContent>
          </>
        )}

        {story?.story?.summary && (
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
                  const aNum = statNumber(row.category, row.awayValue);
                  const hNum = statNumber(row.category, row.homeValue);
                  const total = aNum + hNum;
                  const awayPct = total > 0 ? (aNum / total) * 100 : 50;
                  return (
                    <div key={row.category} className="space-y-1">
                      <div className="flex items-center justify-between text-xs tabular-nums">
                        <span className="font-bold text-foreground">
                          {formatStoryStatValue(row.category, row.awayValue)}
                        </span>
                        <span className="font-medium text-muted-foreground">
                          {label}
                        </span>
                        <span className="font-bold text-foreground">
                          {formatStoryStatValue(row.category, row.homeValue)}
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
