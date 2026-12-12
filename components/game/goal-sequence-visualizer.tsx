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
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { parseToiSeconds } from "@/lib/formatters";
import {
  isShiftOnIceAtGoal,
  normalizeRinkCoordinates,
  parseSituationCode,
} from "@/lib/goal-replay-utils";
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

/* -------------------------------------------------------------------------- */
/* Types & Math Helpers                                                       */
/* -------------------------------------------------------------------------- */

type PlayerRole = "scorer" | "assist1" | "assist2" | "goalie" | "skater";

interface Waypoint {
  t: number; // 0..1 normalized timeline
  x: number; // 0..200 NHL rink coords
  y: number; // 0..85 NHL rink coords
}

interface SimulatedPlayer {
  id: number;
  name: string;
  shortName: string;
  sweaterNumber: string;
  position: string;
  isScoringTeam: boolean;
  role: PlayerRole;
  waypoints: Waypoint[];
}

interface PuckKeyframe {
  t: number;
  x: number;
  y: number;
  carrierId: number | null;
  label: string;
  time: string;
  isPass?: boolean;
  isShot?: boolean;
  isGoal?: boolean;
}

interface GoalReplayModel {
  players: SimulatedPlayer[];
  puckFrames: PuckKeyframe[];
  shotOrigin: { x: number; y: number };
  shotT: number;
  goalT: number;
  scoringAbbrev: string;
  defendingAbbrev: string;
  scoringColor: string;
  oppColor: string;
  strengthLabel: string | null;
  shotTypeLabel: string | null;
  homeCenterLogo: string | null;
  nhlReplayUrl: string | null;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function samplePath(
  waypoints: Waypoint[],
  t: number,
  linear = false
): { x: number; y: number } {
  if (waypoints.length === 0) return { x: 100, y: 42.5 };
  if (t <= waypoints[0].t) return { x: waypoints[0].x, y: waypoints[0].y };
  const last = waypoints[waypoints.length - 1];
  if (t >= last.t) return { x: last.x, y: last.y };

  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    if (t >= a.t && t <= b.t) {
      const span = b.t - a.t;
      const raw = span > 0 ? (t - a.t) / span : 1;
      const u = linear ? raw : smoothstep(0, 1, raw);
      return {
        x: a.x + (b.x - a.x) * u,
        y: a.y + (b.y - a.y) * u,
      };
    }
  }
  return { x: last.x, y: last.y };
}

function formatShortName(first?: string, last?: string): string {
  const f = first?.trim() ?? "";
  const l = last?.trim() ?? "";
  if (f && l) return `${f[0]}. ${l}`;
  return l || f || "Player";
}

function formatShotType(raw?: string): string | null {
  if (!raw) return null;
  return raw
    .replaceAll("-", " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

/** Deterministic pseudo-random offset in [-1, 1] used to spread synthetic skater lanes without hydration drift. */
function stableHash(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}

/** Synthesizes plausible offensive-zone passing origins when no optical sprite JSON is loaded. */
function computeAssistOrigin(
  shotX: number,
  shotY: number,
  position: string,
  isPrimary: boolean,
  seed: number
): { x: number; y: number } {
  const topSide = shotY < 42.5;
  const jitter = stableHash(seed) * 4;

  if (position === "D") {
    return {
      x: clamp(131 + stableHash(seed + 3) * 5, 127, 142),
      y: clamp(topSide ? 24 + jitter : 61 + jitter, 14, 71),
    };
  }

  if (isPrimary) {
    if (shotX >= 170 && Math.abs(shotY - 42.5) < 14) {
      return {
        x: clamp(183 + stableHash(seed + 1) * 4, 172, 191),
        y: clamp(topSide ? 60 + jitter : 25 + jitter, 14, 71),
      };
    }
    return {
      x: clamp(shotX - 10 + stableHash(seed + 2) * 8, 142, 184),
      y: clamp(topSide ? 62 + jitter : 23 + jitter, 13, 72),
    };
  }

  return {
    x: clamp(118 + stableHash(seed + 5) * 14, 96, 140),
    y: clamp(topSide ? 22 + jitter : 63 + jitter, 12, 73),
  };
}

/* -------------------------------------------------------------------------- */
/* Replay Model Builder                                                       */
/* -------------------------------------------------------------------------- */

function buildGoalReplayModel(
  gameId: string | number | undefined,
  goal: NhlGoal,
  playByPlay: NhlPlayByPlayResponse | null | undefined,
  shifts: NhlShiftEntry[],
  isDark: boolean
): GoalReplayModel | null {
  if (!playByPlay || !goal.eventId) return null;

  const plays = playByPlay.plays ?? [];
  const goalPlayIndex = plays.findIndex((p) => p.eventId === goal.eventId);
  if (goalPlayIndex < 0) return null;

  const goalPlay = plays[goalPlayIndex];
  const goalDetails = goalPlay.details;
  const goalPeriod = goalPlay.periodDescriptor?.number ?? 1;
  const goalSec = parseToiSeconds(goalPlay.timeInPeriod);
  const scoringTeamId = goalDetails?.eventOwnerTeamId;
  if (!scoringTeamId) return null;

  const isAwayScoring = scoringTeamId === playByPlay.awayTeam.id;
  const scoringTeam = isAwayScoring ? playByPlay.awayTeam : playByPlay.homeTeam;
  const defendingTeam = isAwayScoring
    ? playByPlay.homeTeam
    : playByPlay.awayTeam;

  const [scoringColor, oppColor] = getDistinctTeamBarColors(
    scoringTeam.abbrev,
    defendingTeam.abbrev,
    isDark,
    "#2563eb",
    "#dc2626"
  );

  const rosterMap = new Map<number, NhlRosterSpot>();
  for (const spot of playByPlay.rosterSpots ?? []) {
    rosterMap.set(spot.playerId, spot);
  }

  // Normalize coordinates so scoring team ALWAYS attacks the RIGHT net (x = 189, y = 42.5)
  const rawGoalX = goalDetails?.xCoord ?? 72;
  const rawGoalY = goalDetails?.yCoord ?? 0;
  const shouldFlip = rawGoalX < 0;

  const toRinkX = (x: number) => normalizeRinkCoordinates(x, 0, shouldFlip).x;
  const toRinkY = (y: number) => normalizeRinkCoordinates(0, y, shouldFlip).y;

  const shotX = toRinkX(rawGoalX);
  const shotY = toRinkY(rawGoalY);

  const scorerId = goalDetails?.scoringPlayerId ?? goal.playerId ?? null;
  const assist1Id =
    goalDetails?.assist1PlayerId ?? goal.assists?.[0]?.playerId ?? null;
  const assist2Id =
    goalDetails?.assist2PlayerId ?? goal.assists?.[1]?.playerId ?? null;
  const defendingGoalieId = goalDetails?.goalieInNetId ?? null;

  // 1. Gather lead-up play-by-play events in the last 30s of this period
  interface RawEvent {
    sec: number;
    x: number;
    y: number;
    label: string;
    time: string;
    primaryPlayerId: number | null;
    secondaryPlayerId: number | null;
    isScoringTeam: boolean;
    isGoal: boolean;
    typeDescKey: string;
  }

  const leadEvents: RawEvent[] = [];
  for (let i = Math.max(0, goalPlayIndex - 14); i <= goalPlayIndex; i++) {
    const p = plays[i];
    if ((p.periodDescriptor?.number ?? 1) !== goalPeriod) continue;
    const pSec = parseToiSeconds(p.timeInPeriod);
    if (goalSec - pSec > 30) continue;
    const d = p.details;
    if (typeof d?.xCoord !== "number" || typeof d?.yCoord !== "number") {
      continue;
    }

    const isGoalEvt = p.eventId === goalPlay.eventId;
    const primaryPid =
      d.scoringPlayerId ??
      d.shootingPlayerId ??
      d.winningPlayerId ??
      d.hittingPlayerId ??
      d.playerId ??
      null;
    const secondaryPid =
      d.losingPlayerId ?? d.blockingPlayerId ?? d.hitteePlayerId ?? null;

    leadEvents.push({
      sec: pSec,
      x: toRinkX(d.xCoord),
      y: toRinkY(d.yCoord),
      label: isGoalEvt
        ? "Goal Shot"
        : p.typeDescKey
            .replaceAll("-", " ")
            .replace(/\b\w/g, (c) => c.toUpperCase()),
      time: p.timeInPeriod ?? "",
      primaryPlayerId: primaryPid,
      secondaryPlayerId: secondaryPid,
      isScoringTeam: d.eventOwnerTeamId === scoringTeamId,
      isGoal: isGoalEvt,
      typeDescKey: p.typeDescKey,
    });
  }

  if (leadEvents.length === 0) return null;

  // 2. Collect ALL on-ice players for both teams at the exact goal moment
  const onIceMap = new Map<
    number,
    {
      id: number;
      name: string;
      shortName: string;
      sweaterNumber: string;
      position: string;
      isScoringTeam: boolean;
      role: PlayerRole;
      shiftSpanSec: number;
      continuesPastGoal: boolean;
    }
  >();

  const registerPlayer = (
    playerId: number,
    isScoring: boolean,
    fallbackFirst?: string,
    fallbackLast?: string,
    shiftSpanSec = 0,
    continuesPastGoal = false
  ) => {
    const existing = onIceMap.get(playerId);
    if (existing) {
      if (shiftSpanSec > existing.shiftSpanSec) {
        existing.shiftSpanSec = shiftSpanSec;
        existing.continuesPastGoal = continuesPastGoal;
      }
      return;
    }
    const spot = rosterMap.get(playerId);
    const first = spot?.firstName?.default ?? fallbackFirst ?? "";
    const last = spot?.lastName?.default ?? fallbackLast ?? "";
    const pos = spot?.positionCode ?? "F";

    let role: PlayerRole = "skater";
    if (playerId === scorerId) role = "scorer";
    else if (playerId === assist1Id) role = "assist1";
    else if (playerId === assist2Id) role = "assist2";
    else if (pos === "G" || playerId === defendingGoalieId) role = "goalie";

    onIceMap.set(playerId, {
      id: playerId,
      name: `${first} ${last}`.trim() || "Player",
      shortName: formatShortName(first, last),
      sweaterNumber:
        spot?.sweaterNumber != null ? String(spot.sweaterNumber) : "•",
      position: pos,
      isScoringTeam: isScoring,
      role,
      shiftSpanSec,
      continuesPastGoal,
    });
  };

  let matchedShiftPlayers = 0;
  for (const sh of shifts) {
    if (sh.typeCode !== 517 || sh.period !== goalPeriod) continue;
    const start = parseToiSeconds(sh.startTime);
    const end = parseToiSeconds(sh.endTime);
    if (isShiftOnIceAtGoal(start, end, goalSec)) {
      matchedShiftPlayers += 1;
      registerPlayer(
        sh.playerId,
        sh.teamId === scoringTeamId,
        sh.firstName,
        sh.lastName,
        Math.max(0, end - start),
        end > goalSec
      );
    }
  }

  if (scorerId) {
    registerPlayer(
      scorerId,
      true,
      goal.firstName?.default,
      goal.lastName?.default
    );
  }
  if (assist1Id) registerPlayer(assist1Id, true);
  if (assist2Id) registerPlayer(assist2Id, true);
  if (defendingGoalieId) registerPlayer(defendingGoalieId, false);

  if (matchedShiftPlayers === 0) {
    for (const ev of leadEvents) {
      if (ev.primaryPlayerId) {
        const spot = rosterMap.get(ev.primaryPlayerId);
        registerPlayer(
          ev.primaryPlayerId,
          spot ? spot.teamId === scoringTeamId : ev.isScoringTeam
        );
      }
      if (ev.secondaryPlayerId) {
        const spot = rosterMap.get(ev.secondaryPlayerId);
        registerPlayer(
          ev.secondaryPlayerId,
          spot ? spot.teamId === scoringTeamId : !ev.isScoringTeam
        );
      }
    }
  }

  const parsedSit = parseSituationCode(goalPlay.situationCode);
  const maxScoringSkaters = parsedSit
    ? isAwayScoring
      ? parsedSit.awaySkaters
      : parsedSit.homeSkaters
    : 6;
  const maxScoringGoalies = parsedSit
    ? isAwayScoring
      ? parsedSit.awayGoalies
      : parsedSit.homeGoalies
    : 1;
  const maxDefendingSkaters = parsedSit
    ? isAwayScoring
      ? parsedSit.homeSkaters
      : parsedSit.awaySkaters
    : 6;
  const maxDefendingGoalies = parsedSit
    ? isAwayScoring
      ? parsedSit.homeGoalies
      : parsedSit.awayGoalies
    : 1;

  const trimTeam = (
    isScoring: boolean,
    maxSkaters: number,
    maxGoalies: number
  ) => {
    const teamPlayers = Array.from(onIceMap.values()).filter(
      (p) => p.isScoringTeam === isScoring
    );
    const goalies = teamPlayers.filter((p) => p.role === "goalie");
    const skaters = teamPlayers.filter((p) => p.role !== "goalie");

    const rolePriority = (r: PlayerRole) =>
      r === "scorer" ? 4 : r === "assist1" ? 3 : r === "assist2" ? 2 : 1;

    skaters.sort((a, b) => {
      const rp = rolePriority(b.role) - rolePriority(a.role);
      if (rp !== 0) return rp;
      if (a.continuesPastGoal !== b.continuesPastGoal) {
        return a.continuesPastGoal ? -1 : 1;
      }
      return b.shiftSpanSec - a.shiftSpanSec;
    });

    goalies.sort((a, b) => {
      if (a.id === defendingGoalieId) return -1;
      if (b.id === defendingGoalieId) return 1;
      return b.shiftSpanSec - a.shiftSpanSec;
    });

    const keepIds = new Set<number>([
      ...skaters.slice(0, maxSkaters).map((p) => p.id),
      ...goalies.slice(0, maxGoalies).map((p) => p.id),
    ]);

    for (const p of teamPlayers) {
      if (!keepIds.has(p.id)) {
        onIceMap.delete(p.id);
      }
    }
  };

  trimTeam(true, maxScoringSkaters, maxScoringGoalies);
  trimTeam(false, maxDefendingSkaters, maxDefendingGoalies);

  // 3. Build Puck Timeline Keyframes (t ∈ [0, 1])
  const SHOT_T = 0.76;
  const GOAL_T = 0.87;

  const puckFrames: PuckKeyframe[] = [];
  const anchoredPlayerWaypoints = new Map<number, Waypoint[]>();

  const addPlayerAnchor = (
    pid: number | null,
    t: number,
    x: number,
    y: number
  ) => {
    if (!pid) return;
    if (!anchoredPlayerWaypoints.has(pid)) {
      anchoredPlayerWaypoints.set(pid, []);
    }
    anchoredPlayerWaypoints.get(pid)!.push({ t, x, y });
  };

  const preGoalEvents = leadEvents.slice(0, -1).slice(-5);
  const assist1Obj = assist1Id ? onIceMap.get(assist1Id) : undefined;
  const assist2Obj = assist2Id ? onIceMap.get(assist2Id) : undefined;
  const hasA2 = Boolean(assist2Obj);
  const hasA1 = Boolean(assist1Obj);

  const passingStartT = hasA2 ? 0.36 : hasA1 ? 0.48 : 0.54;
  const preEndT = preGoalEvents.length > 0 ? passingStartT - 0.08 : 0.0;

  if (preGoalEvents.length > 0) {
    preGoalEvents.forEach((ev, idx) => {
      const frac =
        preGoalEvents.length === 1
          ? 0.08
          : 0.04 +
            (idx / Math.max(1, preGoalEvents.length - 1)) * (preEndT - 0.04);
      const t = clamp(frac, 0.02, preEndT);
      puckFrames.push({
        t,
        x: ev.x,
        y: ev.y,
        carrierId: ev.primaryPlayerId,
        label: ev.label,
        time: ev.time,
      });
      addPlayerAnchor(ev.primaryPlayerId, t, ev.x, ev.y);
      if (ev.secondaryPlayerId) {
        addPlayerAnchor(
          ev.secondaryPlayerId,
          t,
          clamp(ev.x + 5, 10, 190),
          clamp(ev.y + (ev.y > 42.5 ? -4 : 4), 8, 77)
        );
      }
    });
  }

  // Classify play archetype so breakaways & rushes keep trailing skaters in D/neutral zones
  const firstPreEvent = preGoalEvents[0];
  const hasRecentOzoneCycle = preGoalEvents.some(
    (ev) =>
      ev.x >= 125 &&
      (ev.typeDescKey === "shot-on-goal" ||
        ev.typeDescKey === "missed-shot" ||
        ev.typeDescKey === "blocked-shot" ||
        ev.typeDescKey === "faceoff")
  );
  const startsOutsideOzone = Boolean(firstPreEvent && firstPreEvent.x < 120);
  const isBreakaway =
    !hasA1 &&
    !hasA2 &&
    !hasRecentOzoneCycle &&
    (preGoalEvents.length === 0 || startsOutsideOzone);
  const isRush = !isBreakaway && startsOutsideOzone;

  if (assist2Obj) {
    const baseA2 = computeAssistOrigin(
      shotX,
      shotY,
      assist2Obj.position,
      false,
      assist2Obj.id
    );
    const a2Pos = isRush
      ? {
          x: clamp(
            firstPreEvent
              ? firstPreEvent.x + 18
              : 74 + stableHash(assist2Obj.id) * 14,
            44,
            106
          ),
          y: baseA2.y,
        }
      : baseA2;
    const tA2 = preGoalEvents.length > 0 ? 0.38 : 0.14;
    puckFrames.push({
      t: tA2,
      x: a2Pos.x,
      y: a2Pos.y,
      carrierId: assist2Obj.id,
      label: `Pass • ${assist2Obj.shortName}`,
      time: goalPlay.timeInPeriod ?? "",
      isPass: true,
    });
    addPlayerAnchor(assist2Obj.id, tA2, a2Pos.x, a2Pos.y);
  }

  if (assist1Obj) {
    const a1Pos = computeAssistOrigin(
      shotX,
      shotY,
      assist1Obj.position,
      true,
      assist1Obj.id
    );
    const tA1 = hasA2 ? 0.56 : preGoalEvents.length > 0 ? 0.5 : 0.24;
    puckFrames.push({
      t: tA1,
      x: a1Pos.x,
      y: a1Pos.y,
      carrierId: assist1Obj.id,
      label: `Primary Assist • ${assist1Obj.shortName}`,
      time: goalPlay.timeInPeriod ?? "",
      isPass: true,
    });
    addPlayerAnchor(assist1Obj.id, tA1, a1Pos.x, a1Pos.y);
  }

  if (puckFrames.length === 0 && scorerId) {
    const startX = clamp(shotX - 62, 88, 122);
    const startY = clamp(shotY + (shotY > 42.5 ? 8 : -8), 14, 71);
    puckFrames.push({
      t: 0.08,
      x: startX,
      y: startY,
      carrierId: scorerId,
      label: isBreakaway ? "Breakaway" : "Zone Entry",
      time: goalPlay.timeInPeriod ?? "",
    });
    addPlayerAnchor(scorerId, 0.08, startX, startY);
  }

  const scorerObj = scorerId ? onIceMap.get(scorerId) : undefined;
  const shotLabel = formatShotType(goalDetails?.shotType ?? goal.shotType);

  if (puckFrames.length > 0) {
    const prev = puckFrames[puckFrames.length - 1];
    if (prev.carrierId !== scorerId) {
      const receiveT = SHOT_T - 0.06;
      const rx = clamp(shotX - 4, 20, 187);
      const ry = clamp(shotY + (shotY > 42.5 ? 2 : -2), 8, 77);
      puckFrames.push({
        t: receiveT,
        x: rx,
        y: ry,
        carrierId: scorerId,
        label: scorerObj ? `Shot Setup • ${scorerObj.shortName}` : "Shot Setup",
        time: goalPlay.timeInPeriod ?? "",
      });
      addPlayerAnchor(scorerId, receiveT, rx, ry);
    }
  }

  puckFrames.push({
    t: SHOT_T,
    x: shotX,
    y: shotY,
    carrierId: scorerId,
    label: shotLabel
      ? `${shotLabel} Shot • ${scorerObj?.shortName ?? ""}`
      : `Shot • ${scorerObj?.shortName ?? ""}`,
    time: goalPlay.timeInPeriod ?? "",
    isShot: true,
  });
  addPlayerAnchor(scorerId, SHOT_T, shotX, shotY);

  puckFrames.push({
    t: GOAL_T,
    x: 191.2,
    y: 42.5,
    carrierId: null,
    label: `GOAL! ${scorerObj?.shortName ?? ""}`,
    time: goalPlay.timeInPeriod ?? "",
    isGoal: true,
  });

  puckFrames.push({
    t: 1.0,
    x: 191.2,
    y: 42.5,
    carrierId: null,
    label: `GOAL! ${scorerObj?.shortName ?? ""}`,
    time: goalPlay.timeInPeriod ?? "",
    isGoal: true,
  });

  puckFrames.sort((a, b) => a.t - b.t);

  // 4. Zone-aware formations & gliding paths for every player on the ice
  const allPlayers = Array.from(onIceMap.values());
  const attackSkaters = allPlayers.filter(
    (p) => p.isScoringTeam && p.role !== "goalie"
  );
  const defendSkaters = allPlayers.filter(
    (p) => !p.isScoringTeam && p.role !== "goalie"
  );

  const attackNonPrimary = attackSkaters.filter((p) => p.role === "skater");
  const attackForwards = attackNonPrimary.filter((p) => p.position !== "D");
  const attackD = attackNonPrimary.filter((p) => p.position === "D");

  const defendForwards = defendSkaters.filter((p) => p.position !== "D");
  const defendD = defendSkaters.filter((p) => p.position === "D");

  const attackForwardSlots: [number, number][] = isBreakaway
    ? [
        [114, shotY < 42.5 ? 58 : 27],
        [98, shotY < 42.5 ? 24 : 61],
        [86, 42.5],
        [78, shotY < 42.5 ? 64 : 21],
      ]
    : isRush
      ? [
          [156, shotY < 42.5 ? 60 : 25],
          [134, 42.5],
          [116, shotY < 42.5 ? 22 : 63],
          [104, 42.5],
        ]
      : [
          [179, shotY < 42.5 ? 47 : 38],
          [164, shotY < 42.5 ? 64 : 21],
          [152, 42.5],
          [146, shotY < 42.5 ? 20 : 65],
        ];

  const attackDSlots: [number, number][] = isBreakaway
    ? [
        [74, 28],
        [66, 57],
        [70, 42.5],
      ]
    : isRush
      ? [
          [114, 26],
          [102, 59],
          [108, 42.5],
        ]
      : [
          [131, 25],
          [131, 60],
          [135, 42.5],
        ];

  const defendDSlots: [number, number][] = isBreakaway
    ? [
        [
          clamp(shotX - 24, 118, 146),
          clamp(shotY + (shotY < 42.5 ? 6 : -6), 16, 69),
        ],
        [clamp(shotX - 36, 106, 134), shotY < 42.5 ? 56 : 29],
        [118, 42.5],
      ]
    : isRush
      ? [
          [clamp(shotX - 8, 148, 174), shotY < 42.5 ? 36 : 49],
          [154, shotY < 42.5 ? 54 : 31],
          [146, 42.5],
        ]
      : [
          [176, shotY < 42.5 ? 36 : 49],
          [179, shotY < 42.5 ? 50 : 35],
          [168, 42.5],
        ];

  const defendForwardSlots: [number, number][] = isBreakaway
    ? [
        [108, 42.5],
        [92, 24],
        [86, 61],
        [78, 42.5],
      ]
    : isRush
      ? [
          [136, shotY < 42.5 ? 32 : 53],
          [118, 24],
          [112, 61],
          [104, 42.5],
        ]
      : [
          [158, shotY < 42.5 ? 31 : 54],
          [144, 24],
          [144, 61],
          [162, 42.5],
        ];

  const firstPuck = puckFrames[0];
  const shiftFromStartX = clamp(firstPuck.x - 155, -100, 0);

  const simulatedPlayers: SimulatedPlayer[] = allPlayers.map((p) => {
    if (p.role === "goalie") {
      if (p.isScoringTeam) {
        return {
          ...p,
          waypoints: [
            { t: 0, x: 14.5, y: 42.5 },
            { t: 0.5, x: 15.2, y: 42.5 + (firstPuck.y - 42.5) * 0.04 },
            { t: 1, x: 14.8, y: 42.5 },
          ],
        };
      }

      const goalieWaypoints: Waypoint[] = [
        0,
        0.25,
        0.5,
        SHOT_T,
        GOAL_T,
        1,
      ].map((tSample) => {
        const pk = samplePath(puckFrames, tSample, true);
        const angleY = clamp(42.5 + (pk.y - 42.5) * 0.14, 39.2, 45.8);
        const depthX =
          tSample >= GOAL_T
            ? 186.8
            : clamp(185.5 - (190 - pk.x) * 0.03, 183.0, 186.2);
        return { t: tSample, x: depthX, y: angleY };
      });
      return { ...p, waypoints: goalieWaypoints };
    }

    const anchors = [...(anchoredPlayerWaypoints.get(p.id) ?? [])].sort(
      (a, b) => a.t - b.t
    );
    const jitterX = stableHash(p.id * 3) * 3.5;
    const jitterY = stableHash(p.id * 7) * 3.5;

    let endX = 155;
    let endY = 42.5;

    if (p.isScoringTeam) {
      if (p.role === "scorer") {
        endX = shotX;
        endY = shotY;
      } else if (p.role === "assist1" || p.role === "assist2") {
        const lastAnchor = anchors[anchors.length - 1];
        const minAssistX = isRush ? 55 : 128;
        endX = lastAnchor
          ? clamp(lastAnchor.x + (isRush ? 14 : 6), minAssistX, 186)
          : clamp(shotX - 14, minAssistX, 184);
        endY = lastAnchor
          ? clamp(lastAnchor.y + (42.5 - lastAnchor.y) * 0.22, 12, 73)
          : clamp(85 - shotY, 14, 71);
      } else if (p.position === "D") {
        const idx = attackD.findIndex((d) => d.id === p.id);
        const slot = attackDSlots[Math.max(0, idx) % attackDSlots.length];
        endX = clamp(slot[0] + jitterX, isBreakaway || isRush ? 45 : 126, 144);
        endY = clamp(slot[1] + jitterY, 12, 73);
      } else {
        const idx = attackForwards.findIndex((f) => f.id === p.id);
        const slot =
          attackForwardSlots[Math.max(0, idx) % attackForwardSlots.length];
        endX = clamp(slot[0] + jitterX, isBreakaway || isRush ? 60 : 140, 184);
        endY = clamp(slot[1] + jitterY, 12, 73);
      }
    } else {
      if (p.position === "D") {
        const idx = defendD.findIndex((d) => d.id === p.id);
        const slot = defendDSlots[Math.max(0, idx) % defendDSlots.length];
        endX = clamp(
          !isBreakaway && idx === 0
            ? (slot[0] + shotX + 10) / 2
            : slot[0] + jitterX,
          isBreakaway ? 98 : isRush ? 136 : 156,
          184
        );
        endY = clamp(
          !isBreakaway && idx === 0
            ? (slot[1] + shotY) / 2
            : slot[1] + jitterY,
          14,
          71
        );
      } else {
        const idx = defendForwards.findIndex((f) => f.id === p.id);
        const slot =
          defendForwardSlots[Math.max(0, idx) % defendForwardSlots.length];
        endX = clamp(
          slot[0] + jitterX,
          isBreakaway ? 68 : isRush ? 96 : 134,
          174
        );
        endY = clamp(slot[1] + jitterY, 12, 73);
      }
    }

    const waypoints: Waypoint[] = [];

    if (anchors.length === 0 || anchors[0].t > 0.05) {
      const firstRefX = anchors.length > 0 ? anchors[0].x : endX;
      const firstRefY = anchors.length > 0 ? anchors[0].y : endY;
      const travelBack = isBreakaway ? 34 : isRush ? 38 : 16;
      const startX = clamp(
        firstRefX +
          shiftFromStartX * (isBreakaway || isRush ? 0.35 : 0.65) -
          (p.isScoringTeam ? travelBack : travelBack * 0.75),
        26,
        184
      );
      const startY = clamp(firstRefY + jitterY * 1.4, 10, 75);
      waypoints.push({ t: 0, x: startX, y: startY });
    }

    for (const a of anchors) {
      if (
        waypoints.length > 0 &&
        Math.abs(waypoints[waypoints.length - 1].t - a.t) < 0.02
      ) {
        waypoints[waypoints.length - 1] = a;
      } else {
        waypoints.push(a);
      }
    }

    const hasMid = waypoints.some((w) => w.t >= 0.3 && w.t <= 0.65);
    if (!hasMid) {
      const first = waypoints[0];
      waypoints.push({
        t: 0.44,
        x: clamp((first.x + endX) / 2 + jitterX * 0.6, 28, 184),
        y: clamp((first.y + endY) / 2 - jitterY * 0.7, 10, 75),
      });
    }

    const hasShotAnchor = waypoints.some((w) => Math.abs(w.t - SHOT_T) < 0.03);
    if (!hasShotAnchor) {
      waypoints.push({ t: SHOT_T, x: endX, y: endY });
    }

    // Sort before locating shotPt so inserting t=0.44 after SHOT_T never mis-anchors celebrations.
    waypoints.sort((a, b) => a.t - b.t);
    const shotPt =
      waypoints.find((w) => Math.abs(w.t - SHOT_T) < 0.03) ??
      waypoints[waypoints.length - 1];
    const celebX = p.isScoringTeam
      ? clamp(shotPt.x + (p.role === "scorer" ? 6 : 5), 28, 185)
      : clamp(shotPt.x + 3, 28, 185);
    const celebY = p.isScoringTeam
      ? clamp(shotPt.y + (42.5 - shotPt.y) * 0.14, 10, 75)
      : clamp(shotPt.y, 10, 75);
    waypoints.push({ t: 1.0, x: celebX, y: celebY });

    waypoints.sort((a, b) => a.t - b.t);

    return { ...p, waypoints };
  });

  const roleOrder: Record<PlayerRole, number> = {
    goalie: 0,
    skater: 1,
    assist2: 2,
    assist1: 3,
    scorer: 4,
  };
  simulatedPlayers.sort((a, b) => roleOrder[a.role] - roleOrder[b.role]);

  const atkCount = parsedSit ? maxScoringSkaters : attackSkaters.length;
  const defCount = parsedSit ? maxDefendingSkaters : defendSkaters.length;
  const rawStr = goal.strength?.toUpperCase();
  const strengthLabel =
    goal.goalModifier === "empty-net"
      ? `${atkCount}v${defCount} EN`
      : rawStr && rawStr !== "EV"
        ? `${atkCount}v${defCount} ${rawStr}`
        : atkCount > 0 && defCount > 0
          ? `${atkCount}v${defCount}`
          : null;

  const homeCenterLogo =
    getTeamLogoUrl(playByPlay.homeTeam.abbrev, isDark ? "dark" : "light") ||
    playByPlay.homeTeam.logo ||
    null;

  const resolvedGameId = gameId ?? playByPlay.id;
  const nhlReplayUrl = resolvedGameId
    ? `https://www.nhl.com/ppt-replay/goal/${resolvedGameId}/${goal.eventId}`
    : null;

  return {
    players: simulatedPlayers,
    puckFrames,
    shotOrigin: { x: shotX, y: shotY },
    shotT: SHOT_T,
    goalT: GOAL_T,
    scoringAbbrev: scoringTeam.abbrev,
    defendingAbbrev: defendingTeam.abbrev,
    scoringColor,
    oppColor,
    strengthLabel,
    shotTypeLabel: shotLabel,
    homeCenterLogo,
    nhlReplayUrl,
  };
}

/* -------------------------------------------------------------------------- */
/* Component                                                                  */
/* -------------------------------------------------------------------------- */

const BASE_DURATION_MS = 5600;
const SPEED_OPTIONS = [0.5, 1, 1.5] as const;

export function GoalSequenceVisualizer({
  gameId,
  goal,
  playByPlay,
  shifts = [],
}: {
  gameId?: string | number;
  goal: NhlGoal;
  playByPlay?: NhlPlayByPlayResponse | null;
  shifts?: NhlShiftEntry[];
}) {
  const isDark = useIsDarkTheme();
  const clipUid = useId().replaceAll(":", "");
  const [expanded, setExpanded] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<(typeof SPEED_OPTIONS)[number]>(1);
  const [progress, setProgress] = useState(0);
  const [hoveredPlayerId, setHoveredPlayerId] = useState<number | null>(null);
  const [spriteReplay, setSpriteReplay] = useState<ParsedSpriteReplay | null>(
    null
  );
  const [spriteDismissed, setSpriteDismissed] = useState(false);
  const [spriteLoading, setSpriteLoading] = useState(false);
  const [spritePopoverOpen, setSpritePopoverOpen] = useState(false);
  const [spritePaste, setSpritePaste] = useState("");
  const [spriteError, setSpriteError] = useState<string | null>(null);

  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number | null>(null);

  const model = useMemo(
    () => buildGoalReplayModel(gameId, goal, playByPlay, shifts, isDark),
    [gameId, goal, playByPlay, shifts, isDark]
  );

  const rawSpriteUrl = useMemo(
    () => buildNhlSpriteUrl(gameId, goal.eventId),
    [gameId, goal.eventId]
  );

  // Reset loaded sprite data when the underlying goal/game changes
  const [prevSpriteUrl, setPrevSpriteUrl] = useState(rawSpriteUrl);
  if (rawSpriteUrl !== prevSpriteUrl) {
    setPrevSpriteUrl(rawSpriteUrl);
    setSpriteReplay(null);
    setSpriteDismissed(false);
    setSpriteError(null);
    setSpriteLoading(false);
  }

  // Automatically load live optical-tracking sprite JSON when expanded
  useEffect(() => {
    if (!expanded || !rawSpriteUrl || spriteReplay || spriteDismissed) return;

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
  }, [expanded, rawSpriteUrl, spriteReplay, spriteDismissed]);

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
      setSpriteError("Invalid JSON — please upload or paste the full sprite file.");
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

  const durationMs = spriteReplay ? spriteReplay.durationMs : BASE_DURATION_MS;

  useEffect(() => {
    if (!expanded || !playing || !model) {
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
  }, [expanded, playing, speed, model, durationMs]);

  if (!model) return null;

  const spriteSample = spriteReplay
    ? sampleSpriteReplay(spriteReplay, progress)
    : null;

  const puck = spriteSample
    ? spriteSample.puck
    : samplePath(model.puckFrames, progress, true);
  const trailPoints: string[] = [];
  if (spriteSample) {
    trailPoints.push(...spriteSample.trailPoints);
  } else {
    const trailSteps = 12;
    const trailSpan = progress >= model.shotT ? 0.14 : 0.12;
    for (let i = 0; i <= trailSteps; i++) {
      const tTrail = clamp(
        progress - trailSpan + (i / trailSteps) * trailSpan,
        0,
        progress
      );
      const pt = samplePath(model.puckFrames, tTrail, true);
      trailPoints.push(`${pt.x.toFixed(1)},${pt.y.toFixed(1)}`);
    }
  }

  let activeFrame = model.puckFrames[0];
  for (const frame of model.puckFrames) {
    if (progress >= frame.t) activeFrame = frame;
    else break;
  }
  const activeCarrierId = spriteSample
    ? null
    : progress < model.shotT + 0.01
      ? activeFrame.carrierId
      : null;
  const isShotInFlight = spriteSample
    ? false
    : progress >= model.shotT && progress < model.goalT;
  const effectiveGoalT = spriteReplay ? spriteReplay.goalT : model.goalT;
  const isGoalScored = spriteSample
    ? spriteSample.isGoalScored
    : progress >= model.goalT;
  const goalPulse = isGoalScored
    ? clamp((progress - effectiveGoalT) / Math.max(0.02, 1 - effectiveGoalT), 0, 1)
    : 0;

  const completedPasses = spriteSample
    ? []
    : model.puckFrames.filter((f) => f.t <= progress && !f.isGoal);

  const assist1Id = goal.assists?.[0]?.playerId;
  const assist2Id = goal.assists?.[1]?.playerId;

  const renderedPlayers = spriteSample
    ? spriteSample.players.map((sp) => {
        const spot = rosterLookup.get(sp.playerId);
        const first = spot?.firstName?.default ?? "";
        const last = spot?.lastName?.default ?? "";
        const shortName = last
          ? `${first ? `${first[0]}. ` : ""}${last}`
          : `#${sp.sweaterNumber}`;
        const position = spot?.positionCode ?? "";
        const role: PlayerRole =
          sp.playerId === goal.playerId
            ? "scorer"
            : sp.playerId === assist1Id
              ? "assist1"
              : sp.playerId === assist2Id
                ? "assist2"
                : position === "G"
                  ? "goalie"
                  : "skater";
        return {
          id: sp.playerId,
          name: `${first} ${last}`.trim() || shortName,
          shortName,
          sweaterNumber: sp.sweaterNumber,
          position,
          isScoringTeam: sp.teamAbbrev === model.scoringAbbrev,
          role,
          x: sp.x,
          y: sp.y,
        };
      })
    : model.players.map((p) => {
        const pos = samplePath(p.waypoints, progress, false);
        return { ...p, x: pos.x, y: pos.y };
      });

  const focusedPlayer =
    (hoveredPlayerId != null
      ? renderedPlayers.find((p) => p.id === hoveredPlayerId)
      : null) ??
    (activeCarrierId != null
      ? renderedPlayers.find((p) => p.id === activeCarrierId)
      : null) ??
    renderedPlayers.find((p) => p.role === "scorer") ??
    null;

  const rosterPlayersForBar = spriteReplay
    ? spriteReplay.playerRoster.map((sp) => {
        const spot = rosterLookup.get(sp.playerId);
        const first = spot?.firstName?.default ?? "";
        const last = spot?.lastName?.default ?? "";
        const shortName = last
          ? `${first ? `${first[0]}. ` : ""}${last}`
          : `#${sp.sweaterNumber}`;
        const position = spot?.positionCode ?? "";
        const role: PlayerRole =
          sp.playerId === goal.playerId
            ? "scorer"
            : sp.playerId === assist1Id
              ? "assist1"
              : sp.playerId === assist2Id
                ? "assist2"
                : position === "G"
                  ? "goalie"
                  : "skater";
        return {
          id: sp.playerId,
          shortName,
          sweaterNumber: sp.sweaterNumber,
          isScoringTeam: sp.teamAbbrev === model.scoringAbbrev,
          role,
        };
      })
    : model.players;

  const scoringTeamPlayers = rosterPlayersForBar.filter((p) => p.isScoringTeam);
  const defendingTeamPlayers = rosterPlayersForBar.filter(
    (p) => !p.isScoringTeam
  );

  return (
    <div className="mt-2 border-t border-border/60 pt-2">
      <button
        type="button"
        onClick={() => {
          setExpanded((prev) => !prev);
          setProgress(0);
          setPlaying(true);
        }}
        className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md py-1 text-[0.6875rem] font-semibold text-primary transition-colors hover:bg-primary/8"
      >
        <span>2D Goal Replay</span>
        {model.strengthLabel && (
          <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[0.625rem] font-bold text-primary">
            {model.strengthLabel}
          </span>
        )}
        {expanded ? (
          <ChevronUp className="size-3.5" />
        ) : (
          <ChevronDown className="size-3.5" />
        )}
      </button>

      {expanded && (
        <div className="mt-2.5 space-y-3 rounded-xl border border-border bg-muted/30 p-3">
          {/* Top Broadcast Control Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[0.6875rem]">
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => setPlaying((p) => !p)}
              >
                {playing ? (
                  <Pause className="size-3" />
                ) : (
                  <Play className="size-3" />
                )}
                {playing ? "Pause" : "Play"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => {
                  setProgress(0);
                  setPlaying(true);
                }}
              >
                <RotateCcw className="size-3" />
                Replay
              </Button>

              <div className="ml-0.5 inline-flex items-center rounded-md border border-border bg-background/70 p-0.5">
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
                  ? `GOAL! ${model.scoringAbbrev} • ${goal.timeInPeriod ?? ""}${model.shotTypeLabel ? ` • ${model.shotTypeLabel}` : ""}`
                  : isShotInFlight
                    ? `Shot Released • ${model.shotTypeLabel ?? "Shot"}`
                    : `${activeFrame.time ? `${activeFrame.time} • ` : ""}${activeFrame.label}`}
              </Badge>

              {spriteLoading ? (
                <div className="inline-flex items-center gap-1 rounded-md border border-border bg-background/80 px-2 py-0.5 text-[0.625rem] font-medium text-muted-foreground">
                  <Loader2 className="size-3 animate-spin" />
                  <span>Loading Tracking…</span>
                </div>
              ) : spriteReplay ? (
                <div className="inline-flex items-center gap-1 rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[0.625rem] font-semibold text-emerald-600 dark:text-emerald-400">
                  <span>Optical Tracking</span>
                  <button
                    type="button"
                    aria-label="Clear loaded sprite JSON"
                    onClick={() => {
                      setSpriteDismissed(true);
                      setSpriteReplay(null);
                      setProgress(0);
                    }}
                    className="ml-0.5 cursor-pointer rounded hover:bg-emerald-500/20"
                  >
                    <X className="size-3" />
                  </button>
                </div>
              ) : (
                <Popover
                  open={spritePopoverOpen}
                  onOpenChange={(open) => {
                    setSpritePopoverOpen(open);
                    if (!open) setSpriteError(null);
                  }}
                >
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      className="gap-1 text-[0.625rem]"
                    >
                      <Upload className="size-3" />
                      {spriteError ? "Retry / Upload JSON" : "Load Sprite JSON"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent align="end" className="w-80 space-y-2.5 p-3">
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-foreground">
                        NHL Optical-Tracking JSON
                      </p>
                      <p className="text-[0.6875rem] leading-snug text-muted-foreground">
                        {spriteError
                          ? `Auto-fetch error: ${spriteError}. You can still upload or paste an ev*.json file below.`
                          : "Upload or paste an NHL ev*.json sprite file to play back real 10fps player & puck tracking at 60fps."}
                      </p>
                    </div>

                    {spriteDismissed && rawSpriteUrl && (
                      <Button
                        type="button"
                        size="xs"
                        variant="secondary"
                        className="w-full"
                        onClick={() => {
                          setSpriteDismissed(false);
                          setSpriteError(null);
                          setSpritePopoverOpen(false);
                        }}
                      >
                        Load Live Tracking
                      </Button>
                    )}

                    {rawSpriteUrl && (
                      <a
                        href={rawSpriteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[0.6875rem] font-medium text-primary hover:underline"
                      >
                        Open raw sprite JSON in browser
                        <ExternalLink className="size-3" />
                      </a>
                    )}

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
                        placeholder="Or paste sprite JSON array here..."
                        className="w-full rounded-md border border-border bg-background px-2 py-1.5 font-mono text-[0.6875rem] text-foreground outline-none focus:ring-2 focus:ring-ring"
                      />
                      {spriteError && (
                        <p className="text-[0.6875rem] text-destructive">
                          {spriteError}
                        </p>
                      )}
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
              )}

              {model.nhlReplayUrl && (
                <Button
                  asChild
                  variant="outline"
                  size="xs"
                  className="gap-1 text-[0.625rem]"
                >
                  <a
                    href={model.nhlReplayUrl}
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

          {/* Authentic 200x85 NHL Rulebook Rink with Full On-Ice Players */}
          <div className="relative overflow-hidden rounded-xl border border-border bg-card">
            <NhlRinkSvg
              ariaLabel={`2D animated goal replay for ${model.scoringAbbrev} vs ${model.defendingAbbrev}`}
              centerLogo={model.homeCenterLogo}
              centerLogoOpacity={0.22}
              leftBoardLabel={model.scoringAbbrev}
              rightBoardLabel={model.defendingAbbrev}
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
                  fill={model.scoringColor}
                  fillOpacity="0.04"
                />
              }
            >
              {completedPasses.length > 1 && (
                  <polyline
                    points={completedPasses
                      .map((f) => `${f.x.toFixed(1)},${f.y.toFixed(1)}`)
                      .join(" ")}
                    fill="none"
                    stroke={model.scoringColor}
                    strokeOpacity="0.38"
                    strokeWidth="0.9"
                    strokeDasharray="2.2 1.8"
                  />
                )}

                {trailPoints.length > 1 && (
                  <polyline
                    points={trailPoints.join(" ")}
                    fill="none"
                    stroke={
                      isShotInFlight || isGoalScored
                        ? "#f59e0b"
                        : model.scoringColor
                    }
                    strokeOpacity={isShotInFlight ? 0.85 : 0.55}
                    strokeWidth={isShotInFlight ? 1.5 : 1.05}
                    strokeLinecap="round"
                  />
                )}

                {!spriteSample && progress >= model.shotT && (
                  <>
                    <circle
                      cx={model.shotOrigin.x}
                      cy={model.shotOrigin.y}
                      r="1.8"
                      fill="none"
                      stroke={model.scoringColor}
                      strokeOpacity="0.7"
                      strokeWidth="0.7"
                    />
                    <line
                      x1={model.shotOrigin.x}
                      y1={model.shotOrigin.y}
                      x2={isGoalScored ? 191.2 : puck.x}
                      y2={isGoalScored ? 42.5 : puck.y}
                      stroke={model.scoringColor}
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </>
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

                {/* ALL ON-ICE PLAYERS WITH JERSEY NUMBERS */}
                {renderedPlayers.map((p) => {
                  const isCarrier = p.id === activeCarrierId;
                  const isHovered = p.id === hoveredPlayerId;
                  const isScorer = p.role === "scorer";
                  const isGoalie = p.role === "goalie";
                  const fill = p.isScoringTeam
                    ? model.scoringColor
                    : model.oppColor;
                  const radius = isGoalie ? 3.9 : isScorer ? 4.1 : 3.6;

                  return (
                    <g
                      key={p.id}
                      onMouseEnter={() => setHoveredPlayerId(p.id)}
                      onMouseLeave={() => setHoveredPlayerId(null)}
                      className="cursor-pointer"
                    >
                      {(isCarrier ||
                        isHovered ||
                        (isGoalScored && isScorer)) && (
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r={radius + 1.9}
                          fill="none"
                          stroke={
                            isHovered
                              ? "#f59e0b"
                              : isGoalScored && isScorer
                                ? "#ef4444"
                                : "#ffffff"
                          }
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
                  cx={puck.x}
                  cy={puck.y}
                  r={isShotInFlight ? 1.9 : 1.75}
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
              <span>Shot Release</span>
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
                    style={{ backgroundColor: model.scoringColor }}
                  />
                  {model.scoringAbbrev} On Ice ({scoringTeamPlayers.length})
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
                    style={{ backgroundColor: model.oppColor }}
                  />
                  {model.defendingAbbrev} On Ice ({defendingTeamPlayers.length})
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
            {spriteReplay
              ? `Playing real 10fps NHL optical-tracking sprite data (${spriteReplay.frames.length} frames) interpolated smoothly to 60fps. Hover any jersey to highlight.`
              : "Uses official NHL play-by-play event coordinates & on-ice shift rosters; pass origins & off-puck skating lanes are reconstructed. Hover any jersey to highlight."}
          </p>
        </div>
      )}
    </div>
  );
}