"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import { formatPeriodLabel } from "@/lib/gameStatus";
import type {
  NhlPlayByPlayResponse,
  NhlPlayEvent,
  NhlRosterSpot,
} from "@/lib/nhl";
import { getDistinctTeamBarColors, getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { NhlRinkSvg } from "./nhl-rink-svg";

type ShotCategory = "goal" | "shot-on-goal" | "missed-shot" | "blocked-shot";

interface NormalizedShot {
  eventId: number;
  type: ShotCategory;
  period: number;
  periodLabel: string;
  timeInPeriod: string;
  svgX: number;
  svgY: number;
  teamId: number;
  isAway: boolean;
  teamAbbrev: string;
  shooter?: NhlRosterSpot;
  goalie?: NhlRosterSpot;
  blocker?: NhlRosterSpot;
  shotType?: string;
  reason?: string;
  awayScore?: number;
  homeScore?: number;
}

const SHOT_TYPES = new Set<string>([
  "goal",
  "shot-on-goal",
  "missed-shot",
  "blocked-shot",
]);

function formatShotType(raw?: string): string {
  if (!raw) return "Shot";
  return raw
    .replaceAll("-", " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function getPeriodShortLabel(play: NhlPlayEvent): string {
  return formatPeriodLabel(play.periodDescriptor, 1, "short");
}

export function RinkShotMap({
  playByPlay,
}: {
  playByPlay: NhlPlayByPlayResponse;
}) {
  const isDark = useIsDarkTheme();
  const [periodFilter, setPeriodFilter] = useState<string>("all");
  const [teamFilter, setTeamFilter] = useState<"all" | "away" | "home">("all");
  const [showMissedBlocked, setShowMissedBlocked] = useState(true);
  const [selectedEventId, setSelectedEventId] = useState<number | null>(null);

  const awayTeam = playByPlay.awayTeam;
  const homeTeam = playByPlay.homeTeam;
  const [awayColor, homeColor] = getDistinctTeamBarColors(
    awayTeam.abbrev,
    homeTeam.abbrev,
    isDark,
    "#3b82f6",
    "#ef4444"
  );
  const homeCenterLogo =
    getTeamLogoUrl(homeTeam.abbrev, "light") || homeTeam.logo;

  const rosterMap = useMemo(() => {
    const map = new Map<number, NhlRosterSpot>();
    for (const spot of playByPlay.rosterSpots ?? []) {
      map.set(spot.playerId, spot);
    }
    return map;
  }, [playByPlay.rosterSpots]);

  const allShots = useMemo<NormalizedShot[]>(() => {
    const result: NormalizedShot[] = [];

    for (const play of playByPlay.plays ?? []) {
      if (!SHOT_TYPES.has(play.typeDescKey)) continue;
      if (play.periodDescriptor?.periodType === "SO") continue;
      const details = play.details;
      if (
        !details ||
        typeof details.xCoord !== "number" ||
        typeof details.yCoord !== "number"
      ) {
        continue;
      }

      const ownerTeamId = details.eventOwnerTeamId;
      if (!ownerTeamId) continue;

      const isAway = ownerTeamId === awayTeam.id;
      const teamAbbrev = isAway ? awayTeam.abbrev : homeTeam.abbrev;

      // NHL PBP coordinates span x ∈ [-100, 100] and y ∈ [-42.5, 42.5] in rink feet.
      // Standardized layout:
      // - LEFT net (x = 11) is defended by AWAY team (home team attacks LEFT)
      // - RIGHT net (x = 189) is defended by HOME team (away team attacks RIGHT)
      let normX = details.xCoord;
      let normY = details.yCoord;

      const homeDefendsLeft = play.homeTeamDefendingSide === "left";
      const homeDefendsRight = play.homeTeamDefendingSide === "right";

      if (homeDefendsLeft) {
        // Flip so Home defends RIGHT and Away defends LEFT consistently across all periods
        normX = -normX;
        normY = -normY;
      } else if (!homeDefendsRight) {
        // Older/incomplete feeds omit homeTeamDefendingSide: infer side by pushing Away +x and Home -x
        if (isAway && normX < 0) {
          normX = -normX;
          normY = -normY;
        } else if (!isAway && normX > 0) {
          normX = -normX;
          normY = -normY;
        }
      }

      const shooterId =
        details.scoringPlayerId ?? details.shootingPlayerId ?? details.playerId;
      const period = play.periodDescriptor?.number ?? 1;

      result.push({
        eventId: play.eventId,
        type: play.typeDescKey as ShotCategory,
        period,
        periodLabel: getPeriodShortLabel(play),
        timeInPeriod: play.timeInPeriod ?? "",
        // Shift origin from center ice (0, 0) to top-left (0, 0) of the 200x85 SVG; invert y for SVG downward axis
        svgX: Math.max(4, Math.min(196, normX + 100)),
        svgY: Math.max(4, Math.min(81, 42.5 - normY)),
        teamId: ownerTeamId,
        isAway,
        teamAbbrev,
        shooter: shooterId ? rosterMap.get(shooterId) : undefined,
        goalie: details.goalieInNetId
          ? rosterMap.get(details.goalieInNetId)
          : undefined,
        blocker: details.blockingPlayerId
          ? rosterMap.get(details.blockingPlayerId)
          : undefined,
        shotType: details.shotType,
        reason: details.reason,
        awayScore: details.awayScore,
        homeScore: details.homeScore,
      });
    }

    return result;
  }, [
    playByPlay.plays,
    awayTeam.id,
    awayTeam.abbrev,
    homeTeam.abbrev,
    rosterMap,
  ]);

  const availablePeriods = useMemo(() => {
    const set = new Set<number>();
    for (const s of allShots) set.add(s.period);
    return Array.from(set).sort((a, b) => a - b);
  }, [allShots]);

  const filteredShots = useMemo(() => {
    return allShots.filter((shot) => {
      if (periodFilter !== "all" && String(shot.period) !== periodFilter) {
        return false;
      }
      if (teamFilter === "away" && !shot.isAway) return false;
      if (teamFilter === "home" && shot.isAway) return false;
      if (
        !showMissedBlocked &&
        (shot.type === "missed-shot" || shot.type === "blocked-shot")
      ) {
        return false;
      }
      return true;
    });
  }, [allShots, periodFilter, teamFilter, showMissedBlocked]);

  const summary = useMemo(() => {
    const counts = {
      awayGoals: 0,
      awaySog: 0,
      awayAttempts: 0,
      homeGoals: 0,
      homeSog: 0,
      homeAttempts: 0,
    };
    for (const s of allShots) {
      if (periodFilter !== "all" && String(s.period) !== periodFilter) continue;
      if (s.isAway) {
        counts.awayAttempts += 1;
        if (s.type === "goal") {
          counts.awayGoals += 1;
          counts.awaySog += 1;
        } else if (s.type === "shot-on-goal") {
          counts.awaySog += 1;
        }
      } else {
        counts.homeAttempts += 1;
        if (s.type === "goal") {
          counts.homeGoals += 1;
          counts.homeSog += 1;
        } else if (s.type === "shot-on-goal") {
          counts.homeSog += 1;
        }
      }
    }
    return counts;
  }, [allShots, periodFilter]);

  const displayAwaySog =
    periodFilter === "all" && awayTeam.sog != null
      ? awayTeam.sog
      : summary.awaySog;
  const displayHomeSog =
    periodFilter === "all" && homeTeam.sog != null
      ? homeTeam.sog
      : summary.homeSog;

  const selectedShot = useMemo(() => {
    if (selectedEventId != null) {
      const found = filteredShots.find((s) => s.eventId === selectedEventId);
      if (found) return found;
    }
    return (
      [...filteredShots].reverse().find((s) => s.type === "goal") ??
      filteredShots[filteredShots.length - 1] ??
      null
    );
  }, [filteredShots, selectedEventId]);

  const shooterName = selectedShot?.shooter
    ? `${selectedShot.shooter.firstName?.default ?? ""} ${
        selectedShot.shooter.lastName?.default ?? ""
      }`.trim()
    : null;
  const goalieName = selectedShot?.goalie
    ? `${selectedShot.goalie.firstName?.default ?? ""} ${
        selectedShot.goalie.lastName?.default ?? ""
      }`.trim()
    : null;

  return (
    <Card>
      <CardHeader className="gap-3 pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle>Interactive ice rink shot map</CardTitle>
            <CardDescription className="mt-0.5">
              Standardized zones • Tap or hover any marker for shot details
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              size="xs"
              variant={showMissedBlocked ? "secondary" : "outline"}
              onClick={() => setShowMissedBlocked((prev) => !prev)}
            >
              {showMissedBlocked ? "All attempts" : "SOG & goals only"}
            </Button>
          </div>
        </div>

        {/* Filter bar: team + period */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            <Button
              type="button"
              size="xs"
              variant={teamFilter === "all" ? "default" : "outline"}
              onClick={() => setTeamFilter("all")}
            >
              Both teams
            </Button>
            <Button
              type="button"
              size="xs"
              variant={teamFilter === "away" ? "default" : "outline"}
              onClick={() => setTeamFilter("away")}
              className="gap-1.5"
            >
              <span
                aria-hidden="true"
                className="size-2 rounded-full"
                style={{ backgroundColor: awayColor }}
              />
              {awayTeam.abbrev} ({displayAwaySog} SOG)
            </Button>
            <Button
              type="button"
              size="xs"
              variant={teamFilter === "home" ? "default" : "outline"}
              onClick={() => setTeamFilter("home")}
              className="gap-1.5"
            >
              <span
                aria-hidden="true"
                className="size-2 rounded-full"
                style={{ backgroundColor: homeColor }}
              />
              {homeTeam.abbrev} ({displayHomeSog} SOG)
            </Button>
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

      <CardContent className="space-y-3.5 pt-4">
        {/* Attack direction strip */}
        <div className="flex items-center justify-between text-[0.6875rem] font-semibold tracking-tight text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="size-2.5 rounded-full"
              style={{ backgroundColor: homeColor }}
            />
            ← {homeTeam.abbrev} shots on {awayTeam.abbrev} (
            {summary.homeAttempts} att)
          </span>
          <span className="inline-flex items-center gap-1.5">
            {awayTeam.abbrev} shots on {homeTeam.abbrev} ({summary.awayAttempts}{" "}
            att) →
            <span
              aria-hidden="true"
              className="size-2.5 rounded-full"
              style={{ backgroundColor: awayColor }}
            />
          </span>
        </div>

        {/* Official 200x85 ft NHL Rulebook Ice Rink SVG */}
        <div className="relative w-full overflow-hidden rounded-2xl border border-border bg-muted/35 p-1.5 sm:p-2.5">
          <NhlRinkSvg
            ariaLabel={`Shot map for ${awayTeam.abbrev} at ${homeTeam.abbrev}`}
            centerLogo={homeCenterLogo}
            leftBoardLabel={awayTeam.abbrev}
            rightBoardLabel={homeTeam.abbrev}
          >
            {/* Render non-goals first, goals on top */}
            {[...filteredShots]
                .sort((a, b) =>
                  a.type === "goal" ? 1 : b.type === "goal" ? -1 : 0
                )
                .map((shot) => {
                  const color = shot.isAway ? awayColor : homeColor;
                  const isSelected = selectedShot?.eventId === shot.eventId;

                  if (shot.type === "goal") {
                    return (
                      <g
                        key={shot.eventId}
                        role="button"
                        tabIndex={0}
                        aria-label={`Goal by ${shot.teamAbbrev}`}
                        onClick={() => setSelectedEventId(shot.eventId)}
                        onMouseEnter={() => setSelectedEventId(shot.eventId)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelectedEventId(shot.eventId);
                          }
                        }}
                        className="cursor-pointer outline-none"
                      >
                        <circle
                          cx={shot.svgX}
                          cy={shot.svgY}
                          r={isSelected ? 5.2 : 4.2}
                          fill={color}
                          fillOpacity="0.25"
                        />
                        <circle
                          cx={shot.svgX}
                          cy={shot.svgY}
                          r={isSelected ? 3.5 : 3.0}
                          fill="none"
                          stroke="#0f172a"
                          strokeOpacity="0.32"
                          strokeWidth="0.6"
                        />
                        <circle
                          cx={shot.svgX}
                          cy={shot.svgY}
                          r={isSelected ? 3.2 : 2.7}
                          fill={color}
                          stroke="#ffffff"
                          strokeWidth="0.9"
                        />
                      </g>
                    );
                  }

                  if (shot.type === "shot-on-goal") {
                    return (
                      <circle
                        key={shot.eventId}
                        cx={shot.svgX}
                        cy={shot.svgY}
                        r={isSelected ? 2.6 : 1.85}
                        fill={color}
                        fillOpacity={isSelected ? 1 : 0.88}
                        stroke={isSelected ? "#ffffff" : "#0f172a"}
                        strokeOpacity={isSelected ? 1 : 0.3}
                        strokeWidth={isSelected ? 0.7 : 0.35}
                        onClick={() => setSelectedEventId(shot.eventId)}
                        onMouseEnter={() => setSelectedEventId(shot.eventId)}
                        className="cursor-pointer"
                      />
                    );
                  }

                  if (shot.type === "missed-shot") {
                    return (
                      <circle
                        key={shot.eventId}
                        cx={shot.svgX}
                        cy={shot.svgY}
                        r={isSelected ? 2.3 : 1.6}
                        fill="transparent"
                        stroke={color}
                        strokeOpacity={isSelected ? 1 : 0.72}
                        strokeWidth={isSelected ? 0.9 : 0.65}
                        onClick={() => setSelectedEventId(shot.eventId)}
                        onMouseEnter={() => setSelectedEventId(shot.eventId)}
                        className="cursor-pointer"
                      />
                    );
                  }

                  return (
                    <g
                      key={shot.eventId}
                      onClick={() => setSelectedEventId(shot.eventId)}
                      onMouseEnter={() => setSelectedEventId(shot.eventId)}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={shot.svgX}
                        cy={shot.svgY}
                        r={2.4}
                        fill="transparent"
                      />
                      <path
                        d={`M ${shot.svgX - 1.2} ${shot.svgY - 1.2} L ${shot.svgX + 1.2} ${shot.svgY + 1.2} M ${shot.svgX + 1.2} ${shot.svgY - 1.2} L ${shot.svgX - 1.2} ${shot.svgY + 1.2}`}
                        stroke={color}
                        strokeOpacity={isSelected ? 1 : 0.55}
                        strokeWidth={isSelected ? 0.95 : 0.6}
                        strokeLinecap="round"
                      />
                    </g>
                  );
                })}
          </NhlRinkSvg>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[0.6875rem] text-muted-foreground">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-3 rounded-full border-2 border-white bg-primary shadow-2xs" />
              Goal
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-primary/85" />
              Shot on goal
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full border-[1.5px] border-primary" />
              Missed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="font-bold text-primary">×</span>
              Blocked
            </span>
          </div>
          <span className="tabular-nums">
            Showing {filteredShots.length} shot events
          </span>
        </div>

        {/* Active Shot Inspector */}
        {selectedShot ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 px-3.5 py-2.5 text-xs">
            <div className="flex min-w-0 items-center gap-2.5">
              <Avatar className="size-9 shrink-0">
                <AvatarImage
                  src={selectedShot.shooter?.headshot}
                  alt={shooterName ?? selectedShot.teamAbbrev}
                  className="object-cover"
                />
                <AvatarFallback>{selectedShot.teamAbbrev}</AvatarFallback>
              </Avatar>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge
                    variant={
                      selectedShot.type === "goal" ? "live-solid" : "secondary"
                    }
                    className="px-1.5 text-[0.625rem]"
                  >
                    {selectedShot.type === "goal"
                      ? "GOAL"
                      : selectedShot.type === "shot-on-goal"
                        ? "SHOT ON GOAL"
                        : selectedShot.type === "missed-shot"
                          ? "MISSED"
                          : "BLOCKED"}
                  </Badge>
                  <span className="font-bold text-foreground">
                    {selectedShot.teamAbbrev}
                  </span>
                  {selectedShot.shooter ? (
                    <Link
                      href={`/player/${selectedShot.shooter.playerId}`}
                      className="truncate font-semibold text-foreground hover:text-primary hover:underline"
                    >
                      {shooterName}
                      {selectedShot.shooter.sweaterNumber != null
                        ? ` #${selectedShot.shooter.sweaterNumber}`
                        : ""}
                    </Link>
                  ) : (
                    <span className="font-medium text-foreground">
                      Team shot
                    </span>
                  )}
                </div>

                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[0.6875rem] text-muted-foreground">
                  <span>{formatShotType(selectedShot.shotType)}</span>
                  {goalieName && (
                    <>
                      <span aria-hidden="true">•</span>
                      <span>vs {goalieName}</span>
                    </>
                  )}
                  {selectedShot.reason && (
                    <>
                      <span aria-hidden="true">•</span>
                      <span className="capitalize">
                        {selectedShot.reason.replaceAll("-", " ")}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="shrink-0 text-right tabular-nums">
              <div className="font-semibold text-foreground">
                {selectedShot.timeInPeriod} {selectedShot.periodLabel}
              </div>
              {selectedShot.awayScore != null &&
                selectedShot.homeScore != null && (
                  <div className="text-[0.6875rem] text-muted-foreground">
                    {awayTeam.abbrev} {selectedShot.awayScore}–
                    {selectedShot.homeScore} {homeTeam.abbrev}
                  </div>
                )}
            </div>
          </div>
        ) : (
          <p className="py-4 text-center text-xs text-muted-foreground">
            No shot locations recorded yet for this filter.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
