"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { PauseCircle, Play } from "lucide-react";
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
import { TeamLogoBadge } from "@/components/ui/team-logo-badge";
import { formatPeriodLabel } from "@/lib/gameStatus";
import type {
  NhlPlayByPlayResponse,
  NhlPlayEvent,
  NhlRosterSpot,
} from "@/lib/nhl";
import { cn } from "@/lib/utils";
import { PlayEventReplayModal } from "./play-event-replay-modal";

type FeedFilter =
  | "all"
  | "goals"
  | "shots"
  | "penalties"
  | "hits"
  | "faceoffs";

const STOPPAGE_TYPES = new Set([
  "stoppage",
  "period-start",
  "period-end",
  "game-end",
  "delayed-penalty",
]);

const REPLAYABLE_TYPES = new Set([
  "goal",
  "shot-on-goal",
  "missed-shot",
  "blocked-shot",
  "hit",
  "penalty",
]);

function playerLabel(spot?: NhlRosterSpot): string {
  if (!spot) return "";
  const name = `${spot.firstName?.default ?? ""} ${
    spot.lastName?.default ?? ""
  }`.trim();
  if (!name) return "";
  return spot.sweaterNumber != null ? `${name} (#${spot.sweaterNumber})` : name;
}

function formatTitle(raw?: string): string {
  if (!raw) return "";
  return raw
    .replaceAll("-", " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function getPeriodLabel(play: NhlPlayEvent): string {
  return formatPeriodLabel(play.periodDescriptor, 1, "short");
}

export function PlayByPlayFeed({
  playByPlay,
}: {
  playByPlay: NhlPlayByPlayResponse;
}) {
  const [filter, setFilter] = useState<FeedFilter>("all");
  const [periodFilter, setPeriodFilter] = useState<string>("all");
  const [teamFilter, setTeamFilter] = useState<"all" | "away" | "home">("all");
  const [visibleLimit, setVisibleLimit] = useState(50);
  const [replayPlay, setReplayPlay] = useState<NhlPlayEvent | null>(null);

  const rosterMap = useMemo(() => {
    const map = new Map<number, NhlRosterSpot>();
    for (const spot of playByPlay.rosterSpots ?? []) {
      map.set(spot.playerId, spot);
    }
    return map;
  }, [playByPlay.rosterSpots]);

  const availablePeriods = useMemo(() => {
    const set = new Set<number>();
    for (const play of playByPlay.plays ?? []) {
      if (play.periodDescriptor?.number) set.add(play.periodDescriptor.number);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [playByPlay.plays]);

  const filteredPlays = useMemo(() => {
    const plays = [...(playByPlay.plays ?? [])].reverse();
    return plays.filter((play) => {
      if (
        periodFilter !== "all" &&
        String(play.periodDescriptor?.number ?? "") !== periodFilter
      ) {
        return false;
      }

      const owner = play.details?.eventOwnerTeamId;
      if (teamFilter === "away" && owner !== playByPlay.awayTeam.id) {
        return false;
      }
      if (teamFilter === "home" && owner !== playByPlay.homeTeam.id) {
        return false;
      }

      const key = play.typeDescKey;
      if (filter === "goals") return key === "goal";
      if (filter === "shots") {
        return (
          key === "goal" ||
          key === "shot-on-goal" ||
          key === "missed-shot" ||
          key === "blocked-shot"
        );
      }
      if (filter === "penalties") return key === "penalty";
      if (filter === "hits") return key === "hit";
      if (filter === "faceoffs") return key === "faceoff";
      return true;
    });
  }, [
    playByPlay.plays,
    playByPlay.awayTeam.id,
    playByPlay.homeTeam.id,
    filter,
    periodFilter,
    teamFilter,
  ]);

  const visiblePlays = filteredPlays.slice(0, visibleLimit);

  const renderPlayerLink = (playerId?: number) => {
    if (!playerId) return null;
    const spot = rosterMap.get(playerId);
    const label = playerLabel(spot);
    if (!label) return null;
    return (
      <Link
        href={`/player/${playerId}`}
        className="font-semibold text-foreground hover:text-primary hover:underline"
      >
        {label}
      </Link>
    );
  };

  return (
    <Card className="overflow-hidden">
      <CardHeader className="gap-3 pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="text-base font-bold">Plays</CardTitle>
            <CardDescription className="mt-0.5 tabular-nums">
              {filteredPlays.length} events • Most recent first
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <Button
              type="button"
              size="xs"
              variant={teamFilter === "all" ? "secondary" : "ghost"}
              onClick={() => setTeamFilter("all")}
            >
              Both
            </Button>
            <Button
              type="button"
              size="xs"
              variant={teamFilter === "away" ? "secondary" : "ghost"}
              onClick={() => setTeamFilter("away")}
            >
              {playByPlay.awayTeam.abbrev}
            </Button>
            <Button
              type="button"
              size="xs"
              variant={teamFilter === "home" ? "secondary" : "ghost"}
              onClick={() => setTeamFilter("home")}
            >
              {playByPlay.homeTeam.abbrev}
            </Button>
          </div>
        </div>

        {/* Period + Play Type Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                ["all", "All"],
                ["goals", "Goals"],
                ["shots", "Shots"],
                ["penalties", "Penalties"],
                ["hits", "Hits"],
                ["faceoffs", "Face-offs"],
              ] as [FeedFilter, string][]
            ).map(([id, label]) => (
              <Button
                key={id}
                type="button"
                size="xs"
                variant={filter === id ? "default" : "outline"}
                onClick={() => {
                  setFilter(id);
                  setVisibleLimit(50);
                }}
              >
                {label}
              </Button>
            ))}
          </div>

          {availablePeriods.length > 1 && (
            <div className="flex items-center gap-1">
              <Button
                type="button"
                size="xs"
                variant={periodFilter === "all" ? "secondary" : "ghost"}
                onClick={() => setPeriodFilter("all")}
              >
                All
              </Button>
              {availablePeriods.map((p) => (
                <Button
                  key={p}
                  type="button"
                  size="xs"
                  variant={periodFilter === String(p) ? "secondary" : "ghost"}
                  onClick={() => setPeriodFilter(String(p))}
                >
                  {formatPeriodLabel(null, p, "short")}
                </Button>
              ))}
            </div>
          )}
        </div>
      </CardHeader>

      <Separator />

      <CardContent className="p-0">
        {visiblePlays.length === 0 ? (
          <p className="py-10 text-center text-xs text-muted-foreground">
            No play-by-play events match this filter yet.
          </p>
        ) : (
          <div className="divide-y divide-border/70">
            {visiblePlays.map((play) => {
              const type = play.typeDescKey;
              const d = play.details;

              // NHL.com-style centered gray stoppage / period banner
              if (STOPPAGE_TYPES.has(type)) {
                const label =
                  type === "stoppage" && d?.reason
                    ? formatTitle(d.reason)
                    : formatTitle(type);
                return (
                  <div
                    key={play.eventId}
                    className="flex items-center justify-center gap-2 bg-muted/45 px-4 py-2 text-center text-[0.6875rem] font-semibold text-muted-foreground"
                  >
                    <PauseCircle className="size-3.5 shrink-0 opacity-70" />
                    <span>{label}</span>
                    {play.timeRemaining && (
                      <span className="tabular-nums opacity-75">
                        ({play.timeRemaining} {getPeriodLabel(play)})
                      </span>
                    )}
                  </div>
                );
              }

              const isAway = d?.eventOwnerTeamId === playByPlay.awayTeam.id;
              const isHome = d?.eventOwnerTeamId === playByPlay.homeTeam.id;
              const teamAbbrev = isAway
                ? playByPlay.awayTeam.abbrev
                : isHome
                  ? playByPlay.homeTeam.abbrev
                  : null;

              const isGoal = type === "goal";
              const isPenalty = type === "penalty";

              return (
                <div
                  key={play.eventId}
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 text-xs",
                    isGoal && "bg-primary/6"
                  )}
                >
                  {/* NHL.com left clock + period column */}
                  <div className="w-14 shrink-0 text-center tabular-nums">
                    <div className="font-bold text-foreground">
                      {play.timeRemaining ?? play.timeInPeriod ?? "—"}
                    </div>
                    <div className="text-[0.625rem] font-medium text-muted-foreground">
                      {getPeriodLabel(play)}
                    </div>
                  </div>

                  {/* Team crest */}
                  <div className="flex size-7 shrink-0 items-center justify-center">
                    {teamAbbrev ? (
                      <TeamLogoBadge
                        abbrev={teamAbbrev}
                        size="xs"
                        alt={teamAbbrev}
                      />
                    ) : (
                      <span className="text-[0.625rem] font-bold text-muted-foreground">
                        NHL
                      </span>
                    )}
                  </div>

                  {/* Play headline + detail line */}
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-foreground">
                        {formatTitle(type)}
                      </span>
                      {isGoal && (
                        <Badge
                          variant="live-solid"
                          className="px-1.5 py-0 text-[0.625rem]"
                        >
                          GOAL
                        </Badge>
                      )}
                      {isPenalty && (
                        <Badge
                          variant="warning"
                          className="px-1.5 py-0 text-[0.625rem]"
                        >
                          {d?.duration ? `${d.duration} MIN` : "PENALTY"}
                        </Badge>
                      )}
                      {isGoal &&
                        d?.awayScore != null &&
                        d?.homeScore != null && (
                          <span className="ml-auto font-extrabold tabular-nums text-foreground">
                            {playByPlay.awayTeam.abbrev} {d.awayScore}–
                            {d.homeScore} {playByPlay.homeTeam.abbrev}
                          </span>
                        )}
                    </div>

                    <p className="text-xs leading-snug text-muted-foreground">
                      {isGoal && (
                        <>
                          {renderPlayerLink(d?.scoringPlayerId)}
                          {d?.scoringPlayerTotal != null
                            ? ` (${d.scoringPlayerTotal})`
                            : ""}{" "}
                          {d?.shotType
                            ? `${d.shotType.replaceAll("-", " ")} shot`
                            : "goal"}
                          {(d?.assist1PlayerId || d?.assist2PlayerId) && (
                            <>
                              {" — Assists: "}
                              {renderPlayerLink(d.assist1PlayerId)}
                              {d.assist1PlayerId && d.assist2PlayerId
                                ? ", "
                                : ""}
                              {renderPlayerLink(d.assist2PlayerId)}
                            </>
                          )}
                        </>
                      )}

                      {type === "shot-on-goal" && (
                        <>
                          {renderPlayerLink(d?.shootingPlayerId)}{" "}
                          {d?.shotType
                            ? `${d.shotType.replaceAll("-", " ")} shot`
                            : "shot"}{" "}
                          {d?.goalieInNetId && (
                            <>saved by {renderPlayerLink(d.goalieInNetId)}</>
                          )}
                        </>
                      )}

                      {type === "missed-shot" && (
                        <>
                          {renderPlayerLink(d?.shootingPlayerId)}{" "}
                          {d?.shotType
                            ? `${d.shotType.replaceAll("-", " ")} shot`
                            : "shot"}{" "}
                          {d?.reason
                            ? d.reason.replaceAll("-", " ")
                            : "missed"}
                        </>
                      )}

                      {type === "blocked-shot" && (
                        <>
                          {renderPlayerLink(d?.shootingPlayerId)} shot blocked
                          {d?.blockingPlayerId && (
                            <> by {renderPlayerLink(d.blockingPlayerId)}</>
                          )}
                        </>
                      )}

                      {isPenalty && (
                        <>
                          {renderPlayerLink(d?.committedByPlayerId)} —{" "}
                          {formatTitle(d?.descKey)}
                          {d?.drawnByPlayerId && (
                            <> against {renderPlayerLink(d.drawnByPlayerId)}</>
                          )}
                        </>
                      )}

                      {type === "hit" && (
                        <>
                          {renderPlayerLink(d?.hittingPlayerId)} hit{" "}
                          {renderPlayerLink(d?.hitteePlayerId)}
                        </>
                      )}

                      {type === "faceoff" && (
                        <>
                          {renderPlayerLink(d?.winningPlayerId)} face-off won
                          against {renderPlayerLink(d?.losingPlayerId)}
                        </>
                      )}

                      {(type === "giveaway" || type === "takeaway") && (
                        <>
                          {formatTitle(type)} by {renderPlayerLink(d?.playerId)}
                        </>
                      )}

                      {![
                        "goal",
                        "shot-on-goal",
                        "missed-shot",
                        "blocked-shot",
                        "penalty",
                        "hit",
                        "faceoff",
                        "giveaway",
                        "takeaway",
                      ].includes(type) && (
                        <span>
                          {formatTitle(d?.reason ?? d?.descKey ?? type)}
                        </span>
                      )}
                    </p>
                  </div>

                  {REPLAYABLE_TYPES.has(type) && play.eventId != null && (
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      aria-label={`2D Replay · ${type} ${play.timeInPeriod ?? ""} P${play.periodDescriptor?.number ?? ""}`}
                      onClick={() => setReplayPlay(play)}
                      className="shrink-0 gap-1 text-[0.6875rem]"
                    >
                      <Play className="size-3" />
                      <span className="hidden sm:inline">2D Replay</span>
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {filteredPlays.length > visibleLimit && (
          <div className="border-t border-border p-3 text-center">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setVisibleLimit((prev) => prev + 50)}
            >
              Load more plays ({filteredPlays.length - visibleLimit} remaining)
            </Button>
          </div>
        )}
      </CardContent>

      <PlayEventReplayModal
        open={replayPlay != null}
        onOpenChange={(open) => {
          if (!open) setReplayPlay(null);
        }}
        gameId={String(playByPlay.id)}
        play={replayPlay}
        awayTeam={playByPlay.awayTeam}
        homeTeam={playByPlay.homeTeam}
        rosterSpots={playByPlay.rosterSpots}
      />
    </Card>
  );
}
