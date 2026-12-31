"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ExternalLink,
  Loader2,
  MapPin,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import useSWR from "swr";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { TeamLogoBadge } from "@/components/ui/team-logo-badge";
import { jsonFetcher } from "@/lib/fetcher";
import { normalizeRinkCoordinates } from "@/lib/goal-replay-utils";
import { formatPeriodLabel } from "@/lib/gameStatus";
import type { NhlPlayEvent, NhlRosterSpot } from "@/lib/nhl";
import {
  buildNhlSpriteUrl,
  parseSpriteReplayJson,
  sampleSpriteReplay,
} from "@/lib/sprite-replay";
import { getDistinctTeamBarColors, getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";
import { NhlRinkSvg } from "./nhl-rink-svg";

interface PlayEventReplayModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  gameId: string;
  play: NhlPlayEvent | null;
  awayTeam: { id?: number; abbrev: string };
  homeTeam: { id?: number; abbrev: string };
  rosterSpots?: NhlRosterSpot[];
}

function formatEventTitle(raw?: string): string {
  if (!raw) return "Play Event";
  return raw.replaceAll("-", " ").replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function PlayEventReplayBody({
  gameId,
  play,
  awayTeam,
  homeTeam,
  rosterSpots,
}: {
  gameId: string;
  play: NhlPlayEvent;
  awayTeam: { id?: number; abbrev: string };
  homeTeam: { id?: number; abbrev: string };
  rosterSpots: NhlRosterSpot[];
}) {
  const isDark = useIsDarkTheme();
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<0.5 | 1 | 1.5>(1);

  const spriteUrl = play.eventId
    ? buildNhlSpriteUrl(gameId, play.eventId)
    : null;

  const { data: rawSprite, isLoading } = useSWR<unknown>(
    spriteUrl ? `/api/nhle-sprite?url=${encodeURIComponent(spriteUrl)}` : null,
    jsonFetcher,
    {
      revalidateOnFocus: false,
      shouldRetryOnError: false,
    }
  );

  const parsedReplay = useMemo(
    () => (rawSprite ? parseSpriteReplayJson(rawSprite) : null),
    [rawSprite]
  );

  // Animation loop when optical sprite is loaded
  useEffect(() => {
    if (!playing || !parsedReplay) return;
    let rafId = 0;
    let lastTs = performance.now();
    const duration = Math.max(4000, parsedReplay.durationMs);

    const tick = (now: number) => {
      const dt = now - lastTs;
      lastTs = now;
      setProgress((prev) => {
        const next = prev + (dt * speed) / duration;
        if (next >= 1) {
          setPlaying(false);
          return 1;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, parsedReplay, speed]);

  const rosterMap = useMemo(() => {
    const map = new Map<number, NhlRosterSpot>();
    for (const spot of rosterSpots) {
      map.set(spot.playerId, spot);
    }
    return map;
  }, [rosterSpots]);

  const [awayColor, homeColor] = getDistinctTeamBarColors(
    awayTeam.abbrev,
    homeTeam.abbrev,
    isDark
  );
  const homeLogo = getTeamLogoUrl(
    homeTeam.abbrev,
    isDark ? "dark" : "light"
  );
  const ownerAbbrev =
    play.details?.eventOwnerTeamId === awayTeam.id
      ? awayTeam.abbrev
      : play.details?.eventOwnerTeamId === homeTeam.id
        ? homeTeam.abbrev
        : null;
  const periodLabel = formatPeriodLabel(play.periodDescriptor, 1, "short");
  const nhlReplayUrl = `https://www.nhl.com/ppt-replay/${gameId}/${play.eventId}`;

  const sampled = parsedReplay
    ? sampleSpriteReplay(parsedReplay, progress)
    : null;

  const hasCoords =
    typeof play.details?.xCoord === "number" &&
    typeof play.details?.yCoord === "number";
  const snapshotPt = hasCoords
    ? normalizeRinkCoordinates(
        play.details!.xCoord!,
        play.details!.yCoord!,
        false
      )
    : null;

  return (
    <>
      <div className="flex h-1 w-full">
        <div className="w-1/2" style={{ backgroundColor: awayColor }} />
        <div className="w-1/2" style={{ backgroundColor: homeColor }} />
      </div>

      <DialogHeader className="px-5 pt-4 pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
          <div className="flex items-center gap-2.5">
            {ownerAbbrev && <TeamLogoBadge abbrev={ownerAbbrev} size="xs" />}
            <DialogTitle className="text-base font-bold">
              {formatEventTitle(play.typeDescKey)} — 2D Tracking Replay
            </DialogTitle>
          </div>
          <Badge variant="outline" className="tabular-nums">
            {periodLabel} • {play.timeRemaining ?? play.timeInPeriod ?? "—"}
          </Badge>
        </div>
        <DialogDescription className="text-xs">
          Official NHL EDGE optical sprite when published, with instant rink
          coordinate fallback.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-4 px-5 pb-5">
        {isLoading ? (
          <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-xl border border-border bg-muted/20 text-xs text-muted-foreground">
            <Loader2 className="size-5 animate-spin text-primary" />
            <span>Loading NHL optical sprite data…</span>
          </div>
        ) : parsedReplay && sampled ? (
          <>
            <div className="overflow-hidden rounded-xl border border-border bg-muted/25 p-1.5">
              <NhlRinkSvg
                ariaLabel="2D optical play tracking rink"
                centerLogo={getTeamLogoUrl(homeTeam.abbrev, "light") || homeLogo}
                leftBoardLabel={awayTeam.abbrev}
                rightBoardLabel={homeTeam.abbrev}
              >
                {/* Puck trail */}
                {sampled.trailPoints.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth={0.9}
                    strokeDasharray="2 1.5"
                    strokeOpacity={0.7}
                    points={sampled.trailPoints.join(" ")}
                  />
                )}

                {/* Players */}
                {sampled.players.map((pl) => {
                  const isAway = pl.teamAbbrev === awayTeam.abbrev;
                  const fill = isAway ? awayColor : homeColor;
                  return (
                    <g key={pl.key} transform={`translate(${pl.x}, ${pl.y})`}>
                      <circle
                        r={3.2}
                        fill={fill}
                        stroke="#ffffff"
                        strokeWidth={0.65}
                      />
                      <text
                        textAnchor="middle"
                        dy="0.35em"
                        fontSize={2.7}
                        fontWeight={700}
                        fill="#ffffff"
                      >
                        {pl.sweaterNumber}
                      </text>
                    </g>
                  );
                })}

                {/* Puck */}
                {sampled.puck && (
                  <circle
                    cx={sampled.puck.x}
                    cy={sampled.puck.y}
                    r={1.6}
                    fill="#0f172a"
                    stroke="#f59e0b"
                    strokeWidth={0.7}
                  />
                )}
              </NhlRinkSvg>
            </div>

            {/* Playback Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 px-3 py-2">
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="xs"
                  variant="default"
                  onClick={() => {
                    if (progress >= 1) setProgress(0);
                    setPlaying((p) => !p);
                  }}
                  className="gap-1"
                >
                  {playing ? (
                    <>
                      <Pause className="size-3.5" />
                      Pause
                    </>
                  ) : (
                    <>
                      <Play className="size-3.5" />
                      Play
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => {
                    setProgress(0);
                    setPlaying(true);
                  }}
                >
                  <RotateCcw className="size-3.5" />
                </Button>
              </div>

              <input
                type="range"
                min={0}
                max={1000}
                value={Math.round(progress * 1000)}
                aria-label="Replay timeline scrubber"
                onChange={(e) => {
                  setPlaying(false);
                  setProgress(Number(e.target.value) / 1000);
                }}
                className="h-1.5 flex-1 cursor-pointer accent-primary"
              />

              <div className="flex items-center gap-1">
                {([0.5, 1, 1.5] as const).map((rate) => (
                  <Button
                    key={rate}
                    type="button"
                    size="xs"
                    variant={speed === rate ? "secondary" : "ghost"}
                    onClick={() => setSpeed(rate)}
                    className={cn("px-2 text-[0.6875rem] tabular-nums")}
                  >
                    {rate}x
                  </Button>
                ))}
              </div>
            </div>

            {/* On-Ice Players Legend */}
            <div className="flex flex-wrap gap-1.5">
              {parsedReplay.playerRoster.map((p) => {
                const spot = rosterMap.get(p.playerId);
                const last = spot?.lastName?.default ?? "";
                const isAway = p.teamAbbrev === awayTeam.abbrev;
                return (
                  <Badge
                    key={p.key}
                    variant="outline"
                    className="gap-1.5 text-[0.6875rem]"
                  >
                    <span
                      className="size-2 rounded-full"
                      style={{
                        backgroundColor: isAway ? awayColor : homeColor,
                      }}
                    />
                    <span>
                      #{p.sweaterNumber} {last || p.teamAbbrev}
                    </span>
                  </Badge>
                );
              })}
            </div>
          </>
        ) : (
          /* Graceful Event Snapshot Rink View when sprite JSON isn't published */
          <div className="space-y-3">
            <div className="overflow-hidden rounded-xl border border-border bg-muted/25 p-1.5">
              <NhlRinkSvg
                ariaLabel="Event rink location snapshot"
                centerLogo={getTeamLogoUrl(homeTeam.abbrev, "light") || homeLogo}
                leftBoardLabel={awayTeam.abbrev}
                rightBoardLabel={homeTeam.abbrev}
              >
                {snapshotPt && (
                  <g transform={`translate(${snapshotPt.x}, ${snapshotPt.y})`}>
                    <circle
                      r={5.2}
                      fill={
                        ownerAbbrev === awayTeam.abbrev ? awayColor : homeColor
                      }
                      fillOpacity={0.22}
                    />
                    <circle
                      r={2.8}
                      fill={
                        ownerAbbrev === awayTeam.abbrev ? awayColor : homeColor
                      }
                      stroke="#ffffff"
                      strokeWidth={0.75}
                    />
                  </g>
                )}
              </NhlRinkSvg>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                <MapPin className="size-3.5 text-primary" />
                <span>
                  Optical sprite unavailable for this event — showing official
                  rink coordinate snapshot
                  {play.details?.zoneCode
                    ? ` (${play.details.zoneCode}-zone)`
                    : ""}
                  .
                </span>
              </div>
              <a
                href={nhlReplayUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
              >
                Open on NHL.com
                <ExternalLink className="size-3" />
              </a>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

export function PlayEventReplayModal({
  open,
  onOpenChange,
  gameId,
  play,
  awayTeam,
  homeTeam,
  rosterSpots = [],
}: PlayEventReplayModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl overflow-hidden p-0">
        {open && play && (
          <PlayEventReplayBody
            key={play.eventId}
            gameId={gameId}
            play={play}
            awayTeam={awayTeam}
            homeTeam={homeTeam}
            rosterSpots={rosterSpots}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
