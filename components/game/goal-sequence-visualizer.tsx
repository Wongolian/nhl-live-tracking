"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Upload,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CollapsibleContent } from "@/components/ui/collapsible";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { getGoalTeamAbbrev } from "@/lib/game-helpers";
import {
  buildNhlSpriteUrl,
  parseSpriteReplayJson,
  sampleSpriteReplay,
  type ParsedSpriteReplay,
} from "@/lib/sprite-replay";
import type {
  NhlGoal,
  NhlPlayByPlayResponse,
  NhlRosterSpot,
  NhlShiftEntry,
} from "@/lib/nhl";
import { getDistinctTeamBarColors, getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";
import { NhlRinkSvg } from "./nhl-rink-svg";

const SPEED_OPTIONS = [0.5, 1, 1.5, 2] as const;
type PlayerRole = "scorer" | "assist1" | "assist2" | "goalie" | "skater";

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function formatShotType(raw?: string): string | null {
  if (!raw) return null;
  const s = raw.trim().toLowerCase();
  if (s === "wrist") return "Wrist Shot";
  if (s === "snap") return "Snap Shot";
  if (s === "slap") return "Slap Shot";
  if (s === "backhand") return "Backhand";
  if (s === "tip-in" || s === "tip") return "Tip-In";
  if (s === "deflected") return "Deflection";
  if (s === "wrap-around") return "Wrap-Around";
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function GoalSequenceVisualizer({
  gameId,
  goal,
  playByPlay,
  controlledExpanded,
}: {
  gameId?: string | number;
  goal: NhlGoal;
  playByPlay?: NhlPlayByPlayResponse | null;
  shifts?: NhlShiftEntry[];
  controlledExpanded?: boolean;
}) {
  const isDark = useIsDarkTheme();
  const clipUid = useId().replaceAll(":", "");
  const [internalExpanded, setInternalExpanded] = useState(false);
  const isControlled = controlledExpanded !== undefined;
  const expanded = isControlled ? controlledExpanded : internalExpanded;
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<(typeof SPEED_OPTIONS)[number]>(1);
  const [progress, setProgress] = useState(0);

  const [prevControlled, setPrevControlled] = useState(controlledExpanded);
  if (isControlled && controlledExpanded !== prevControlled) {
    setPrevControlled(controlledExpanded);
    if (controlledExpanded) {
      setProgress(0);
      setPlaying(true);
    }
  }
  const [hoveredPlayerId, setHoveredPlayerId] = useState<number | null>(null);
  const [spriteReplay, setSpriteReplay] = useState<ParsedSpriteReplay | null>(
    null
  );
  const [spriteLoading, setSpriteLoading] = useState(false);
  const [spritePopoverOpen, setSpritePopoverOpen] = useState(false);
  const [spritePaste, setSpritePaste] = useState("");
  const [spriteError, setSpriteError] = useState<string | null>(null);
  const [fetchNonce, setFetchNonce] = useState(0);

  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number | null>(null);

  const rawSpriteUrl = useMemo(
    () => buildNhlSpriteUrl(gameId, goal.eventId),
    [gameId, goal.eventId]
  );

  // Reset loaded sprite data when the underlying goal/game changes
  const [prevSpriteUrl, setPrevSpriteUrl] = useState(rawSpriteUrl);
  if (rawSpriteUrl !== prevSpriteUrl) {
    setPrevSpriteUrl(rawSpriteUrl);
    setSpriteReplay(null);
    setSpriteError(null);
    setSpriteLoading(false);
  }

  // Automatically load NHL optical-tracking sprite JSON when expanded
  useEffect(() => {
    if (!expanded || !rawSpriteUrl || spriteReplay) return;

    const controller = new AbortController();
    let cancelled = false;

    async function fetchSprite() {
      setSpriteLoading(true);
      setSpriteError(null);

      try {
        const res = await fetch(
          `/api/nhle-sprite?url=${encodeURIComponent(rawSpriteUrl!)}`,
          { signal: controller.signal }
        );
        const json: unknown = await res.json();

        if (cancelled) return;

        if (!res.ok) {
          const msg =
            typeof json === "object" && json !== null && "error" in json
              ? String((json as { error: unknown }).error)
              : `HTTP ${res.status}`;
          throw new Error(msg);
        }

        const parsed = parseSpriteReplayJson(json);
        if (!parsed) {
          throw new Error("Unrecognized sprite JSON format.");
        }

        setSpriteReplay(parsed);
        setProgress(0);
        setPlaying(true);
      } catch (err) {
        if (cancelled || controller.signal.aborted) return;
        setSpriteError(
          err instanceof Error
            ? err.message
            : "Could not load sprite tracking JSON."
        );
      } finally {
        if (!cancelled && !controller.signal.aborted) {
          setSpriteLoading(false);
        }
      }
    }

    fetchSprite();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [expanded, rawSpriteUrl, spriteReplay, fetchNonce]);

  const meta = useMemo(() => {
    const awayAbbrev = playByPlay?.awayTeam?.abbrev?.toUpperCase() ?? "AWAY";
    const homeAbbrev = playByPlay?.homeTeam?.abbrev?.toUpperCase() ?? "HOME";
    const scoringAbbrev =
      getGoalTeamAbbrev(goal).toUpperCase() ||
      (awayAbbrev !== "AWAY" ? awayAbbrev : "NHL");
    const defendingAbbrev =
      scoringAbbrev === homeAbbrev ? awayAbbrev : homeAbbrev;

    const [scoringColor, oppColor] = getDistinctTeamBarColors(
      scoringAbbrev,
      defendingAbbrev,
      isDark
    );

    const homeCenterLogo =
      homeAbbrev !== "HOME"
        ? getTeamLogoUrl(homeAbbrev, "light")
        : null;

    const rawStrength = goal.strength?.trim().toLowerCase();
    const strengthLabel =
      rawStrength && rawStrength !== "ev" ? rawStrength.toUpperCase() : null;

    const nhlReplayUrl =
      gameId && goal.eventId
        ? `https://www.nhl.com/ppt-replay/goal/${gameId}/${goal.eventId}`
        : null;

    return {
      scoringAbbrev,
      defendingAbbrev,
      scoringColor,
      oppColor,
      homeCenterLogo,
      strengthLabel,
      shotTypeLabel: formatShotType(goal.shotType),
      nhlReplayUrl,
    };
  }, [gameId, goal, playByPlay, isDark]);

  const rosterLookup = useMemo(() => {
    const map = new Map<number, NhlRosterSpot>();
    for (const r of playByPlay?.rosterSpots ?? []) {
      map.set(r.playerId, r);
    }
    return map;
  }, [playByPlay?.rosterSpots]);

  const handleParseSpriteText = (text: string) => {
    setSpriteError(null);
    try {
      const json: unknown = JSON.parse(text);
      const parsed = parseSpriteReplayJson(json);
      if (!parsed) {
        setSpriteError("Unrecognized sprite JSON format.");
        return;
      }
      setSpriteReplay(parsed);
      setProgress(0);
      setPlaying(true);
      setSpritePaste("");
      setSpritePopoverOpen(false);
    } catch {
      setSpriteError(
        "Invalid JSON — please upload or paste the full sprite file."
      );
    }
  };

  const handleSpriteFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        handleParseSpriteText(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const durationMs = spriteReplay?.durationMs ?? 5_000;

  useEffect(() => {
    if (!expanded || !playing || !spriteReplay) {
      lastFrameRef.current = null;
      return;
    }

    const tick = (now: number) => {
      if (lastFrameRef.current == null) {
        lastFrameRef.current = now;
      }
      const dt = Math.min(80, now - lastFrameRef.current);
      lastFrameRef.current = now;

      setProgress((prev) => {
        const next = prev + (dt * speed) / durationMs;
        return next >= 1 ? next - 1 : next;
      });

      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current != null) window.cancelAnimationFrame(rafRef.current);
      lastFrameRef.current = null;
    };
  }, [expanded, playing, speed, spriteReplay, durationMs]);

  if (!rawSpriteUrl) return null;

  const spriteSample = spriteReplay
    ? sampleSpriteReplay(spriteReplay, progress)
    : null;
  const isGoalScored = spriteSample?.isGoalScored ?? false;
  const effectiveGoalT = spriteReplay?.goalT ?? 0.9;
  const goalPulse = isGoalScored
    ? clamp(
        (progress - effectiveGoalT) / Math.max(0.02, 1 - effectiveGoalT),
        0,
        1
      )
    : 0;

  const assist1Id = goal.assists?.[0]?.playerId;
  const assist2Id = goal.assists?.[1]?.playerId;

  const mapPlayerRole = (playerId: number, position: string): PlayerRole => {
    if (playerId === goal.playerId) return "scorer";
    if (playerId === assist1Id || playerId === assist2Id) {
      return playerId === assist1Id ? "assist1" : "assist2";
    }
    return position === "G" ? "goalie" : "skater";
  };

  const renderedPlayers = (spriteSample?.players ?? []).map((sp) => {
    const spot = rosterLookup.get(sp.playerId);
    const first = spot?.firstName?.default ?? "";
    const last = spot?.lastName?.default ?? "";
    const shortName = last
      ? `${first ? `${first[0]}. ` : ""}${last}`
      : `#${sp.sweaterNumber}`;
    const position = spot?.positionCode ?? "";
    return {
      id: sp.playerId,
      name: `${first} ${last}`.trim() || shortName,
      shortName,
      sweaterNumber: sp.sweaterNumber,
      position,
      isScoringTeam: sp.teamAbbrev === meta.scoringAbbrev,
      role: mapPlayerRole(sp.playerId, position),
      x: sp.x,
      y: sp.y,
    };
  });

  const focusedPlayer =
    (hoveredPlayerId != null
      ? renderedPlayers.find((p) => p.id === hoveredPlayerId)
      : null) ??
    renderedPlayers.find((p) => p.role === "scorer") ??
    null;

  const rosterPlayersForBar = (spriteReplay?.playerRoster ?? []).map((sp) => {
    const spot = rosterLookup.get(sp.playerId);
    const first = spot?.firstName?.default ?? "";
    const last = spot?.lastName?.default ?? "";
    const shortName = last
      ? `${first ? `${first[0]}. ` : ""}${last}`
      : `#${sp.sweaterNumber}`;
    const position = spot?.positionCode ?? "";
    return {
      id: sp.playerId,
      shortName,
      sweaterNumber: sp.sweaterNumber,
      isScoringTeam: sp.teamAbbrev === meta.scoringAbbrev,
      role: mapPlayerRole(sp.playerId, position),
    };
  });

  const scoringTeamPlayers = rosterPlayersForBar.filter((p) => p.isScoringTeam);
  const defendingTeamPlayers = rosterPlayersForBar.filter(
    (p) => !p.isScoringTeam
  );

  return (
    <div className={isControlled ? "" : "mt-2 border-t border-border/60 pt-2"}>
      {!isControlled && (
        <button
          type="button"
          onClick={() => {
            setInternalExpanded((prev) => !prev);
            setProgress(0);
            setPlaying(true);
          }}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md py-1 text-[0.6875rem] font-semibold text-primary transition-colors hover:bg-primary/8"
        >
          <span>2D Goal Replay</span>
          {meta.strengthLabel && (
            <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[0.625rem] font-bold text-primary">
              {meta.strengthLabel}
            </span>
          )}
          {expanded ? (
            <ChevronUp className="size-3.5" />
          ) : (
            <ChevronDown className="size-3.5" />
          )}
        </button>
      )}

      <CollapsibleContent open={expanded}>
        <div className="mt-2.5 space-y-2.5 rounded-xl border border-border bg-muted/25 p-3">
          {spriteLoading && !spriteReplay ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
              <Loader2 className="size-6 animate-spin text-primary" />
              <p className="text-xs font-medium text-muted-foreground">
                Loading NHL optical-tracking sprite…
              </p>
            </div>
          ) : !spriteReplay || !spriteSample ? (
            <div className="flex flex-col items-center justify-center gap-3 py-8 text-center">
              <p className="max-w-md text-xs text-muted-foreground">
                {spriteError
                  ? `Optical-tracking sprite unavailable (${spriteError}).`
                  : "NHL optical-tracking sprite is not available for this goal yet."}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button
                  type="button"
                  size="xs"
                  variant="secondary"
                  onClick={() => setFetchNonce((n) => n + 1)}
                >
                  Retry
                </Button>

                <Popover
                  open={spritePopoverOpen}
                  onOpenChange={(open) => setSpritePopoverOpen(open)}
                >
                  <PopoverTrigger asChild>
                    <Button type="button" size="xs" variant="outline" className="gap-1">
                      <Upload className="size-3" />
                      Upload Sprite JSON
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent align="center" className="w-80 space-y-2.5 p-3">
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-foreground">
                        NHL Optical-Tracking JSON
                      </p>
                      <p className="text-[0.6875rem] leading-snug text-muted-foreground">
                        Upload or paste an NHL <span className="font-mono">ev*.json</span>{" "}
                        sprite file.
                      </p>
                    </div>
                    <a
                      href={rawSpriteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[0.6875rem] font-medium text-primary hover:underline"
                    >
                      Open raw sprite JSON in browser
                      <ExternalLink className="size-3" />
                    </a>
                    <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-md border border-dashed border-border bg-muted/40 px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted">
                      <Upload className="size-3.5 text-primary" />
                      <span>Choose .json file</span>
                      <input
                        type="file"
                        accept=".json,application/json"
                        onChange={handleSpriteFile}
                        className="sr-only"
                      />
                    </label>
                    <div className="space-y-1.5">
                      <textarea
                        rows={3}
                        value={spritePaste}
                        onChange={(e) => setSpritePaste(e.target.value)}
                        placeholder="Or paste sprite JSON array here…"
                        className="w-full rounded-md border border-border bg-background px-2 py-1.5 font-mono text-[0.6875rem] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      />
                      <Button
                        type="button"
                        size="xs"
                        className="w-full"
                        disabled={!spritePaste.trim()}
                        onClick={() => handleParseSpriteText(spritePaste)}
                      >
                        Play Optical Tracking
                      </Button>
                    </div>
                  </PopoverContent>
                </Popover>

                {meta.nhlReplayUrl && (
                  <Button asChild size="xs" variant="outline" className="gap-1">
                    <a
                      href={meta.nhlReplayUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      NHL.com 2D
                      <ExternalLink className="size-3" />
                    </a>
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* Controls + Optical Tracking Status */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="xs"
                    variant="secondary"
                    onClick={() => setPlaying((p) => !p)}
                    aria-label={playing ? "Pause goal replay" : "Play goal replay"}
                    className="gap-1"
                  >
                    {playing ? (
                      <>
                        <Pause className="size-3" />
                        Pause
                      </>
                    ) : (
                      <>
                        <Play className="size-3" />
                        Play
                      </>
                    )}
                  </Button>

                  <Button
                    type="button"
                    size="xs"
                    variant="ghost"
                    aria-label="Restart goal replay"
                    onClick={() => {
                      setProgress(0);
                      setPlaying(true);
                    }}
                  >
                    <RotateCcw className="size-3" />
                  </Button>

                  <div className="ml-1 inline-flex items-center rounded-md border border-border bg-background p-0.5">
                    {SPEED_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setSpeed(opt)}
                        className={cn(
                          "cursor-pointer rounded px-1.5 py-0.5 text-[0.625rem] font-semibold tabular-nums transition-colors",
                          speed === opt
                            ? "bg-primary text-primary-foreground"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {opt}x
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge
                    variant={isGoalScored ? "destructive" : "secondary"}
                    className="max-w-full truncate tabular-nums"
                  >
                    {isGoalScored
                      ? `GOAL! ${meta.scoringAbbrev} • ${goal.timeInPeriod ?? ""}${meta.shotTypeLabel ? ` • ${meta.shotTypeLabel}` : ""}`
                      : `${goal.timeInPeriod ?? "Live"} • Optical Tracking`}
                  </Badge>

                  <div className="inline-flex items-center gap-1 rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[0.625rem] font-semibold text-emerald-600 dark:text-emerald-400">
                    <span>Optical Tracking</span>
                  </div>

                  {meta.nhlReplayUrl && (
                    <Button
                      asChild
                      variant="outline"
                      size="xs"
                      className="gap-1 text-[0.625rem]"
                    >
                      <a
                        href={meta.nhlReplayUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        NHL.com 2D
                        <ExternalLink className="size-3" />
                      </a>
                    </Button>
                  )}
                </div>
              </div>

              {/* Authentic 200x85 NHL Rulebook Rink (Optical Sprite Playback) */}
              <div className="relative overflow-hidden rounded-xl border border-border bg-muted/25 p-1.5">
                <NhlRinkSvg
                  ariaLabel={`2D optical-tracking goal replay for ${meta.scoringAbbrev} vs ${meta.defendingAbbrev}`}
                  centerLogo={meta.homeCenterLogo}
                  leftBoardLabel={meta.scoringAbbrev}
                  rightBoardLabel={meta.defendingAbbrev}
                  rightGoalHighlight={isGoalScored}
                  defsExtra={
                    <radialGradient id={`goal-light-${clipUid}`}>
                      <stop offset="0%" stopColor="#ef4444" stopOpacity="0.95" />
                      <stop offset="55%" stopColor="#ef4444" stopOpacity="0.35" />
                      <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
                    </radialGradient>
                  }
                  underlay={
                    <rect
                      x="125"
                      y="0"
                      width="75"
                      height="85"
                      fill={meta.scoringColor}
                      fillOpacity="0.04"
                    />
                  }
                >
                  {spriteSample.trailPoints.length > 1 && (
                    <polyline
                      points={spriteSample.trailPoints.join(" ")}
                      fill="none"
                      stroke={isGoalScored ? "#f59e0b" : meta.scoringColor}
                      strokeOpacity={0.65}
                      strokeWidth={1.15}
                      strokeLinecap="round"
                    />
                  )}

                  {isGoalScored && (
                    <g>
                      <circle
                        cx="191.2"
                        cy="42.5"
                        r={2.5 + goalPulse * 14}
                        fill="none"
                        stroke="#ef4444"
                        strokeOpacity={Math.max(0, 0.85 - goalPulse * 0.85)}
                        strokeWidth="1.1"
                      />
                      <circle
                        cx="195.2"
                        cy="42.5"
                        r="5.5"
                        fill={`url(#goal-light-${clipUid})`}
                        opacity={0.7 + Math.sin(goalPulse * Math.PI * 3) * 0.3}
                      />
                      <circle cx="195.2" cy="42.5" r="1.4" fill="#ef4444" />
                    </g>
                  )}

                  {/* On-Ice Players from NHL Optical Tracking */}
                  {renderedPlayers.map((p) => {
                    const isHovered = p.id === hoveredPlayerId;
                    const isScorer = p.role === "scorer";
                    const isGoalie = p.role === "goalie";
                    const fill = p.isScoringTeam
                      ? meta.scoringColor
                      : meta.oppColor;
                    const radius = isGoalie ? 3.9 : isScorer ? 4.1 : 3.6;

                    return (
                      <g
                        key={p.id}
                        onMouseEnter={() => setHoveredPlayerId(p.id)}
                        onMouseLeave={() => setHoveredPlayerId(null)}
                        className="cursor-pointer"
                      >
                        {(isHovered || (isGoalScored && isScorer)) && (
                          <circle
                            cx={p.x}
                            cy={p.y}
                            r={radius + 1.9}
                            fill="none"
                            stroke={isHovered ? "#f59e0b" : "#ef4444"}
                            strokeOpacity="0.9"
                            strokeWidth="0.9"
                          />
                        )}

                        <circle
                          cx={p.x}
                          cy={p.y + 0.55}
                          r={radius}
                          fill="#000000"
                          fillOpacity="0.22"
                        />

                        <circle
                          cx={p.x}
                          cy={p.y}
                          r={radius}
                          fill={fill}
                          stroke="#ffffff"
                          strokeWidth={isGoalie ? 1.15 : 0.85}
                          strokeDasharray={isGoalie ? "2.4 1.1" : undefined}
                        />

                        <text
                          x={p.x}
                          y={p.y + 0.25}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill="#ffffff"
                          className="pointer-events-none text-[3.1px] font-extrabold tabular-nums"
                        >
                          {p.sweaterNumber}
                        </text>
                      </g>
                    );
                  })}

                  {focusedPlayer && (
                    <g className="pointer-events-none">
                      <rect
                        x={clamp(focusedPlayer.x - 16, 4, 164)}
                        y={
                          focusedPlayer.y > 18
                            ? focusedPlayer.y - 10.5
                            : focusedPlayer.y + 5.8
                        }
                        width="32"
                        height="5.2"
                        rx="2.2"
                        fill={isDark ? "#0f172a" : "#111827"}
                        fillOpacity="0.88"
                      />
                      <text
                        x={clamp(focusedPlayer.x, 20, 180)}
                        y={
                          (focusedPlayer.y > 18
                            ? focusedPlayer.y - 10.5
                            : focusedPlayer.y + 5.8) + 2.7
                        }
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill="#ffffff"
                        className="text-[2.6px] font-semibold"
                      >
                        {focusedPlayer.shortName}
                        {focusedPlayer.role === "scorer"
                          ? " (G)"
                          : focusedPlayer.role === "assist1" ||
                              focusedPlayer.role === "assist2"
                            ? " (A)"
                            : focusedPlayer.role === "goalie"
                              ? " (Glt)"
                              : ""}
                      </text>
                    </g>
                  )}

                  <circle
                    cx={spriteSample.puck.x}
                    cy={spriteSample.puck.y}
                    r={1.8}
                    fill="#09090b"
                    stroke="#ffffff"
                    strokeWidth="0.75"
                  />
                </NhlRinkSvg>
              </div>

              {/* Interactive Timeline Scrubber */}
              <div className="space-y-1">
                <div className="relative flex items-center">
                  <input
                    type="range"
                    min={0}
                    max={1000}
                    value={Math.round(progress * 1000)}
                    aria-label="Scrub goal replay timeline"
                    onChange={(e) => {
                      setPlaying(false);
                      setProgress(Number(e.target.value) / 1000);
                    }}
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-muted accent-primary"
                  />
                </div>
                <div className="flex items-center justify-between text-[0.625rem] font-medium text-muted-foreground">
                  <span>Build-up</span>
                  <span>Sequence</span>
                  <span className="text-destructive/90">Goal</span>
                </div>
              </div>

              {/* On-Ice Matchup Bar */}
              <div className="grid grid-cols-1 gap-2 text-[0.6875rem] sm:grid-cols-2">
                <div className="rounded-lg border border-border/60 bg-card p-2.5">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-bold text-foreground">
                      <span
                        className="size-2.5 rounded-full"
                        style={{ backgroundColor: meta.scoringColor }}
                      />
                      {meta.scoringAbbrev} On Ice ({scoringTeamPlayers.length})
                    </span>
                    <span className="text-[0.625rem] text-muted-foreground">
                      Scoring team
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {scoringTeamPlayers.map((p) => (
                      <Link
                        key={p.id}
                        href={`/player/${p.id}`}
                        onMouseEnter={() => setHoveredPlayerId(p.id)}
                        onMouseLeave={() => setHoveredPlayerId(null)}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[0.6875rem] font-medium transition-colors",
                          hoveredPlayerId === p.id
                            ? "border-amber-500 bg-amber-500/15 text-foreground"
                            : p.role === "scorer"
                              ? "border-primary/40 bg-primary/10 font-semibold text-foreground"
                              : "border-transparent bg-muted text-foreground hover:border-border hover:text-primary"
                        )}
                      >
                        <span className="text-[0.625rem] font-bold text-muted-foreground tabular-nums">
                          #{p.sweaterNumber}
                        </span>
                        <span>{p.shortName}</span>
                        {p.role === "scorer" && (
                          <span className="rounded bg-primary px-1 text-[0.5625rem] font-bold text-primary-foreground">
                            G
                          </span>
                        )}
                        {(p.role === "assist1" || p.role === "assist2") && (
                          <span className="rounded bg-secondary px-1 text-[0.5625rem] font-bold text-foreground">
                            A
                          </span>
                        )}
                        {p.role === "goalie" && (
                          <span className="text-[0.5625rem] text-muted-foreground">
                            Glt
                          </span>
                        )}
                      </Link>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg border border-border/60 bg-card p-2.5">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-bold text-foreground">
                      <span
                        className="size-2.5 rounded-full"
                        style={{ backgroundColor: meta.oppColor }}
                      />
                      {meta.defendingAbbrev} On Ice (
                      {defendingTeamPlayers.length})
                    </span>
                    <span className="text-[0.625rem] text-muted-foreground">
                      Defending team
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {defendingTeamPlayers.map((p) => (
                      <Link
                        key={p.id}
                        href={`/player/${p.id}`}
                        onMouseEnter={() => setHoveredPlayerId(p.id)}
                        onMouseLeave={() => setHoveredPlayerId(null)}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[0.6875rem] font-medium transition-colors",
                          hoveredPlayerId === p.id
                            ? "border-amber-500 bg-amber-500/15 text-foreground"
                            : "border-transparent bg-muted text-muted-foreground hover:border-border hover:text-foreground"
                        )}
                      >
                        <span className="text-[0.625rem] font-bold tabular-nums">
                          #{p.sweaterNumber}
                        </span>
                        <span>{p.shortName}</span>
                        {p.role === "goalie" && (
                          <span className="rounded bg-background/70 px-1 text-[0.5625rem] font-semibold">
                            G
                          </span>
                        )}
                      </Link>
                    ))}
                  </div>
                </div>
              </div>

              <p className="text-[0.625rem] text-muted-foreground">
                Playing real 10fps NHL optical-tracking sprite data (
                {spriteReplay.frames.length} frames) interpolated smoothly to
                60fps. Hover any jersey to highlight.
              </p>
            </>
          )}
        </div>
      </CollapsibleContent>
    </div>
  );
}
