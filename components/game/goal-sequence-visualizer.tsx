"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, Pause, Play, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { parseToiSeconds } from "@/lib/formatters";
import {
  isShiftOnIceAtGoal,
  normalizeRinkCoordinates,
  parseSituationCode,
} from "@/lib/goal-replay-utils";
import type {
  NhlGoal,
  NhlPlayByPlayResponse,
  NhlRosterSpot,
  NhlShiftEntry,
} from "@/lib/nhl";
import { getTeamBarColor, getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";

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
}

const END_ZONE_CIRCLES: [number, number][] = [
  [31, 20.5],
  [31, 64.5],
  [169, 20.5],
  [169, 64.5],
];

const NEUTRAL_DOTS: [number, number][] = [
  [80, 20.5],
  [80, 64.5],
  [120, 20.5],
  [120, 64.5],
];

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

/** Deterministic pseudo-random offset in [-1, 1] from playerId so layout never jitters */
function stableHash(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}

/** Pick a realistic offensive-zone passing origin for an assister given shot location & position */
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
    // Point pass from the offensive blue line
    return {
      x: clamp(131 + stableHash(seed + 3) * 5, 127, 142),
      y: clamp(topSide ? 24 + jitter : 61 + jitter, 14, 71),
    };
  }

  if (isPrimary) {
    // Primary assist: cross-ice royal-road feed or behind-the-net setup if shot is in low slot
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

  // Secondary assist: breakout / high-wall transition feed
  return {
    x: clamp(118 + stableHash(seed + 5) * 14, 96, 140),
    y: clamp(topSide ? 22 + jitter : 63 + jitter, 12, 73),
  };
}

/* -------------------------------------------------------------------------- */
/* Replay Model Builder                                                       */
/* -------------------------------------------------------------------------- */

function buildGoalReplayModel(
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

  const scoringColor = getTeamBarColor(scoringTeam.abbrev, isDark, "#2563eb");
  const rawOppColor = getTeamBarColor(defendingTeam.abbrev, isDark, "#dc2626");
  const oppColor =
    rawOppColor.toLowerCase() === scoringColor.toLowerCase()
      ? "#f59e0b"
      : rawOppColor;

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

  // 2. Collect ALL on-ice players for both teams at the exact goal moment.
  //    In NHL shiftcharts, post-goal faceoff shifts start at `start === goalSec`
  //    while the players who were actually on the ice for the goal satisfy:
  //    `start < goalSec && goalSec <= end` (or `start === 0` if goalSec === 0).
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
    const isOnIce = isShiftOnIceAtGoal(start, end, goalSec);
    if (isOnIce) {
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

  // Always guarantee scorer, assisters, and defending goalie are present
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

  // Only fall back to lead-up event actors if shiftcharts had no data for this goal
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

  // Parse NHL 4-digit situationCode: [awayGoalies][awaySkaters][homeSkaters][homeGoalies]
  // e.g. "1551" = 5v5 with both goalies, "1541" = 5v4, "0651" = away 6v5 pulled goalie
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

  // Enforce exact legal on-ice counts so a mid-play line-change overlap can never
  // put extra skaters on the ice (keeps scorer/assisters first, then active shifts).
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
  //    [0.00 .. 0.76] build-up + passing sequence -> [0.76 .. 0.87] shot flight -> [0.87 .. 1.00] celebration
  const SHOT_T = 0.76;
  const GOAL_T = 0.87;

  const puckFrames: PuckKeyframe[] = [];
  const anchoredPlayerWaypoints = new Map<number, Waypoint[]>();

  const addPlayerAnchor = (pid: number | null, t: number, x: number, y: number) => {
    if (!pid) return;
    if (!anchoredPlayerWaypoints.has(pid)) {
      anchoredPlayerWaypoints.set(pid, []);
    }
    anchoredPlayerWaypoints.get(pid)!.push({ t, x, y });
  };

  const preGoalEvents = leadEvents.slice(0, -1).slice(-5); // up to 5 lead-up events
  const assist1Obj = assist1Id ? onIceMap.get(assist1Id) : undefined;
  const assist2Obj = assist2Id ? onIceMap.get(assist2Id) : undefined;
  const hasA2 = Boolean(assist2Obj);
  const hasA1 = Boolean(assist1Obj);

  // Reserve clean passing window before SHOT_T for assisters
  const passingStartT = hasA2 ? 0.36 : hasA1 ? 0.48 : 0.54;
  const preEndT = preGoalEvents.length > 0 ? passingStartT - 0.08 : 0.0;

  if (preGoalEvents.length > 0) {
    preGoalEvents.forEach((ev, idx) => {
      const frac =
        preGoalEvents.length === 1
          ? 0.08
          : 0.04 + (idx / Math.max(1, preGoalEvents.length - 1)) * (preEndT - 0.04);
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

  // Insert Secondary Assist -> Primary Assist -> Scorer passing chain
  if (assist2Obj) {
    const a2Pos = computeAssistOrigin(
      shotX,
      shotY,
      assist2Obj.position,
      false,
      assist2Obj.id
    );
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
    const tA1 = hasA2
      ? 0.56
      : preGoalEvents.length > 0
        ? 0.5
        : 0.24;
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

  // If unassisted & no lead-up events, create a smooth skate-in drive by the scorer!
  if (puckFrames.length === 0 && scorerId) {
    const startX = clamp(shotX - 38, 84, 152);
    const startY = clamp(shotY + (shotY > 42.5 ? 10 : -10), 12, 73);
    puckFrames.push({
      t: 0.08,
      x: startX,
      y: startY,
      carrierId: scorerId,
      label: "Zone Entry",
      time: goalPlay.timeInPeriod ?? "",
    });
    addPlayerAnchor(scorerId, 0.08, startX, startY);
  }

  // Shot release keyframe (EXACT NHL play-by-play goal coordinates!)
  const scorerObj = scorerId ? onIceMap.get(scorerId) : undefined;
  const shotLabel = formatShotType(goalDetails?.shotType ?? goal.shotType);

  // Brief carry into shot spot so scorer clearly receives pass before shooting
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

  // Puck crosses goal line into the back of the net!
  puckFrames.push({
    t: GOAL_T,
    x: 191.2,
    y: 42.5,
    carrierId: null,
    label: `GOAL! ${scorerObj?.shortName ?? ""}`,
    time: goalPlay.timeInPeriod ?? "",
    isGoal: true,
  });

  // Hold puck in net during celebration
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

  // 4. Generate smooth, realistic hockey formations & gliding paths for EVERY player on the ice!
  const allPlayers = Array.from(onIceMap.values());
  const attackSkaters = allPlayers.filter(
    (p) => p.isScoringTeam && p.role !== "goalie"
  );
  const defendSkaters = allPlayers.filter(
    (p) => !p.isScoringTeam && p.role !== "goalie"
  );

  // Assign slot roles for non-anchored supporting attackers & defenders
  const attackNonPrimary = attackSkaters.filter((p) => p.role === "skater");
  const attackForwards = attackNonPrimary.filter((p) => p.position !== "D");
  const attackD = attackNonPrimary.filter((p) => p.position === "D");

  const defendForwards = defendSkaters.filter((p) => p.position !== "D");
  const defendD = defendSkaters.filter((p) => p.position === "D");

  // Offensive support slots (net-front, weak-side circle, high slot, left point, right point)
  const attackForwardSlots: [number, number][] = [
    [179, shotY < 42.5 ? 47 : 38], // net-front screen / backdoor
    [164, shotY < 42.5 ? 64 : 21], // weak-side wing
    [152, 42.5], // high slot bumper
    [146, shotY < 42.5 ? 20 : 65], // strong-side wall
  ];
  const attackDSlots: [number, number][] = [
    [131, 25], // left point
    [131, 60], // right point
    [135, 42.5], // center point
  ];

  // Defensive box/coverage slots
  const defendDSlots: [number, number][] = [
    [176, shotY < 42.5 ? 36 : 49], // strong-side D angling shooter
    [179, shotY < 42.5 ? 50 : 35], // net-front weak-side D
    [168, 42.5], // slot D
  ];
  const defendForwardSlots: [number, number][] = [
    [158, shotY < 42.5 ? 31 : 54], // center collapsing into slot
    [144, 24], // high wing covering point
    [144, 61], // weak-side wing covering point
    [162, 42.5], // extra backchecker
  ];

  const firstPuck = puckFrames[0];
  const shiftFromStartX = clamp(firstPuck.x - 155, -75, 0);

  const simulatedPlayers: SimulatedPlayer[] = allPlayers.map((p) => {
    // Goalies
    if (p.role === "goalie") {
      if (p.isScoringTeam) {
        // Attacking team's goalie sits in opposite left crease
        return {
          ...p,
          waypoints: [
            { t: 0, x: 14.5, y: 42.5 },
            { t: 0.5, x: 15.2, y: 42.5 + (firstPuck.y - 42.5) * 0.04 },
            { t: 1, x: 14.8, y: 42.5 },
          ],
        };
      }

      // Defending goalie actively squares up to puck across the timeline!
      const goalieWaypoints: Waypoint[] = [0, 0.25, 0.5, SHOT_T, GOAL_T, 1].map(
        (tSample) => {
          const pk = samplePath(puckFrames, tSample, true);
          const angleY = clamp(42.5 + (pk.y - 42.5) * 0.14, 39.2, 45.8);
          const depthX =
            tSample >= GOAL_T
              ? 186.8
              : clamp(185.5 - (190 - pk.x) * 0.03, 183.0, 186.2);
          return { t: tSample, x: depthX, y: angleY };
        }
      );
      return { ...p, waypoints: goalieWaypoints };
    }

    // Skaters: start from any real recorded play-by-play anchors
    const anchors = [...(anchoredPlayerWaypoints.get(p.id) ?? [])].sort(
      (a, b) => a.t - b.t
    );
    const jitterX = stableHash(p.id * 3) * 3.5;
    const jitterY = stableHash(p.id * 7) * 3.5;

    // Determine target offensive/defensive zone slot at shot time (t = SHOT_T)
    let endX = 155;
    let endY = 42.5;

    if (p.isScoringTeam) {
      if (p.role === "scorer") {
        endX = shotX;
        endY = shotY;
      } else if (p.role === "assist1" || p.role === "assist2") {
        const lastAnchor = anchors[anchors.length - 1];
        endX = lastAnchor
          ? clamp(lastAnchor.x + 6, 128, 186)
          : clamp(shotX - 14, 130, 184);
        endY = lastAnchor
          ? clamp(lastAnchor.y + (42.5 - lastAnchor.y) * 0.22, 12, 73)
          : clamp(85 - shotY, 14, 71);
      } else if (p.position === "D") {
        const idx = attackD.findIndex((d) => d.id === p.id);
        const slot = attackDSlots[Math.max(0, idx) % attackDSlots.length];
        endX = clamp(slot[0] + jitterX, 126, 144);
        endY = clamp(slot[1] + jitterY, 12, 73);
      } else {
        const idx = attackForwards.findIndex((f) => f.id === p.id);
        const slot =
          attackForwardSlots[Math.max(0, idx) % attackForwardSlots.length];
        endX = clamp(slot[0] + jitterX, 140, 184);
        endY = clamp(slot[1] + jitterY, 12, 73);
      }
    } else {
      if (p.position === "D") {
        const idx = defendD.findIndex((d) => d.id === p.id);
        const slot = defendDSlots[Math.max(0, idx) % defendDSlots.length];
        // Blend slightly toward shooter on strong-side D
        endX = clamp(
          idx === 0 ? (slot[0] + shotX + 10) / 2 : slot[0] + jitterX,
          156,
          184
        );
        endY = clamp(
          idx === 0 ? (slot[1] + shotY) / 2 : slot[1] + jitterY,
          14,
          71
        );
      } else {
        const idx = defendForwards.findIndex((f) => f.id === p.id);
        const slot =
          defendForwardSlots[Math.max(0, idx) % defendForwardSlots.length];
        endX = clamp(slot[0] + jitterX, 134, 174);
        endY = clamp(slot[1] + jitterY, 12, 73);
      }
    }

    const waypoints: Waypoint[] = [];

    // Ensure t = 0 start position (gliding in smoothly with the play's starting zone!)
    if (anchors.length === 0 || anchors[0].t > 0.05) {
      const firstRefX = anchors.length > 0 ? anchors[0].x : endX;
      const firstRefY = anchors.length > 0 ? anchors[0].y : endY;
      const startX = clamp(
        firstRefX + shiftFromStartX * 0.65 - (p.isScoringTeam ? 16 : 10),
        48,
        184
      );
      const startY = clamp(firstRefY + jitterY * 1.4, 10, 75);
      waypoints.push({ t: 0, x: startX, y: startY });
    }

    // Add every exact recorded play-by-play anchor
    for (const a of anchors) {
      // Avoid duplicate t collisions
      if (
        waypoints.length > 0 &&
        Math.abs(waypoints[waypoints.length - 1].t - a.t) < 0.02
      ) {
        waypoints[waypoints.length - 1] = a;
      } else {
        waypoints.push(a);
      }
    }

    // Add mid-sequence glide point if player has no anchors near middle
    const hasMid = waypoints.some((w) => w.t >= 0.3 && w.t <= 0.65);
    if (!hasMid) {
      const first = waypoints[0];
      waypoints.push({
        t: 0.44,
        x: clamp((first.x + endX) / 2 + jitterX * 0.6, 55, 184),
        y: clamp((first.y + endY) / 2 - jitterY * 0.7, 10, 75),
      });
    }

    // Ensure target slot at shot release (t = SHOT_T)
    const hasShotAnchor = waypoints.some((w) => Math.abs(w.t - SHOT_T) < 0.03);
    if (!hasShotAnchor) {
      waypoints.push({ t: SHOT_T, x: endX, y: endY });
    }

    // Post-shot follow-through / celebration glide (t = 1.0)
    const shotPt = waypoints[waypoints.length - 1];
    const celebX = p.isScoringTeam
      ? clamp(
          shotPt.x + (p.role === "scorer" ? 6 : 4),
          125,
          185
        )
      : clamp(shotPt.x + 2, 130, 185);
    const celebY = p.isScoringTeam
      ? clamp(shotPt.y + (42.5 - shotPt.y) * 0.14, 10, 75)
      : clamp(shotPt.y, 10, 75);
    waypoints.push({ t: 1.0, x: celebX, y: celebY });

    waypoints.sort((a, b) => a.t - b.t);

    return { ...p, waypoints };
  });

  // Sort render order so goalies & supporting skaters draw first, assisters & scorer draw on top!
  const roleOrder: Record<PlayerRole, number> = {
    goalie: 0,
    skater: 1,
    assist2: 2,
    assist1: 3,
    scorer: 4,
  };
  simulatedPlayers.sort((a, b) => roleOrder[a.role] - roleOrder[b.role]);

  // Strength badge (prefer official situationCode counts)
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
  };
}

/* -------------------------------------------------------------------------- */
/* Component                                                                  */
/* -------------------------------------------------------------------------- */

const BASE_DURATION_MS = 5600;
const SPEED_OPTIONS = [0.5, 1, 1.5] as const;

export function GoalSequenceVisualizer({
  goal,
  playByPlay,
  shifts = [],
}: {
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

  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number | null>(null);

  const model = useMemo(
    () => buildGoalReplayModel(goal, playByPlay, shifts, isDark),
    [goal, playByPlay, shifts, isDark]
  );

  // Smooth 60fps animation loop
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
        const next = prev + (dt * speed) / BASE_DURATION_MS;
        return next >= 1 ? next - 1 : next;
      });

      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current != null) window.cancelAnimationFrame(rafRef.current);
      lastFrameRef.current = null;
    };
  }, [expanded, playing, speed, model]);

  if (!model) return null;

  // Sample current puck position + fading trail
  const puck = samplePath(model.puckFrames, progress, true);
  const trailPoints: string[] = [];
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

  // Active phase label & puck carrier
  let activeFrame = model.puckFrames[0];
  for (const frame of model.puckFrames) {
    if (progress >= frame.t) activeFrame = frame;
    else break;
  }
  const activeCarrierId =
    progress < model.shotT + 0.01 ? activeFrame.carrierId : null;
  const isShotInFlight = progress >= model.shotT && progress < model.goalT;
  const isGoalScored = progress >= model.goalT;
  const goalPulse = isGoalScored
    ? clamp((progress - model.goalT) / (1 - model.goalT), 0, 1)
    : 0;

  // Completed pass lines (show faint tactical lines between completed puck keyframes)
  const completedPasses = model.puckFrames.filter(
    (f) => f.t <= progress && !f.isGoal
  );

  // Sample all on-ice player positions at current progress
  const renderedPlayers = model.players.map((p) => {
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

  const scoringTeamPlayers = model.players.filter((p) => p.isScoringTeam);
  const defendingTeamPlayers = model.players.filter((p) => !p.isScoringTeam);

  return (
    <div className="mt-2 border-t border-border/60 pt-2">
      <button
        type="button"
        onClick={() => {
          setExpanded((prev) => !prev);
          setProgress(0);
          setPlaying(true);
        }}
        className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md py-1 text-[11px] font-semibold text-primary transition-colors hover:bg-primary/8"
      >
        <span>2D Goal Replay</span>
        {model.strengthLabel && (
          <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold text-primary">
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
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5">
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
                      "cursor-pointer rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums transition-colors",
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
          </div>

          {/* Authentic 200x85 NHL Rulebook Rink with Full On-Ice Players */}
          <div className="relative overflow-hidden rounded-xl border border-border bg-card">
            <svg
              viewBox="0 0 200 85"
              className="block h-auto w-full select-none"
              role="img"
              aria-label={`2D animated goal replay for ${model.scoringAbbrev} vs ${model.defendingAbbrev}`}
            >
              <defs>
                <clipPath id={`goal-rink-${clipUid}`}>
                  <rect
                    x="0.75"
                    y="0.75"
                    width="198.5"
                    height="83.5"
                    rx="28"
                  />
                </clipPath>
                <radialGradient id={`goal-light-${clipUid}`}>
                  <stop offset="0%" stopColor="#ef4444" stopOpacity="0.95" />
                  <stop offset="55%" stopColor="#ef4444" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
                </radialGradient>
              </defs>

              {/* Ice surface & outer boards */}
              <rect
                x="0.75"
                y="0.75"
                width="198.5"
                height="83.5"
                rx="28"
                className="fill-card stroke-border"
                strokeWidth="1.2"
              />

              <g clipPath={`url(#goal-rink-${clipUid})`}>
                {/* Subtle offensive-zone highlight on the attacked side */}
                <rect
                  x="125"
                  y="0"
                  width="75"
                  height="85"
                  fill={model.scoringColor}
                  fillOpacity="0.04"
                />

                {/* Goal lines */}
                <line
                  x1="11"
                  y1="0"
                  x2="11"
                  y2="85"
                  stroke="#ef4444"
                  strokeOpacity="0.38"
                  strokeWidth="0.6"
                />
                <line
                  x1="189"
                  y1="0"
                  x2="189"
                  y2="85"
                  stroke="#ef4444"
                  strokeOpacity="0.52"
                  strokeWidth="0.7"
                />

                {/* Goalie Restricted Area Trapezoids */}
                <g
                  stroke="#ef4444"
                  strokeOpacity="0.36"
                  strokeWidth="0.5"
                  fill="none"
                >
                  <line x1="11" y1="33.5" x2="0.75" y2="28.5" />
                  <line x1="11" y1="51.5" x2="0.75" y2="56.5" />
                  <line x1="189" y1="33.5" x2="199.25" y2="28.5" />
                  <line x1="189" y1="51.5" x2="199.25" y2="56.5" />
                </g>

                {/* Blue lines */}
                <line
                  x1="75"
                  y1="0"
                  x2="75"
                  y2="85"
                  stroke="#2563eb"
                  strokeOpacity="0.45"
                  strokeWidth="1.4"
                />
                <line
                  x1="125"
                  y1="0"
                  x2="125"
                  y2="85"
                  stroke="#2563eb"
                  strokeOpacity="0.48"
                  strokeWidth="1.4"
                />

                {/* Center red line */}
                <line
                  x1="100"
                  y1="0"
                  x2="100"
                  y2="85"
                  stroke="#ef4444"
                  strokeOpacity="0.44"
                  strokeWidth="1.25"
                  strokeDasharray="3 1.75"
                />

                {/* Center faceoff circle & home logo watermark */}
                <circle
                  cx="100"
                  cy="42.5"
                  r="15"
                  fill="none"
                  stroke="#2563eb"
                  strokeOpacity="0.34"
                  strokeWidth="0.65"
                />
                {model.homeCenterLogo && (
                  <image
                    href={model.homeCenterLogo}
                    x="88"
                    y="30.5"
                    width="24"
                    height="24"
                    opacity="0.22"
                    preserveAspectRatio="xMidYMid meet"
                  />
                )}
                <circle
                  cx="100"
                  cy="42.5"
                  r="1.05"
                  fill="#2563eb"
                  fillOpacity="0.5"
                />

                {/* All 4 End-Zone Faceoff Circles + Hash Marks + L-Restraints */}
                {END_ZONE_CIRCLES.map(([cx, cy]) => (
                  <g key={`${cx}-${cy}`}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r="15"
                      fill="none"
                      stroke="#ef4444"
                      strokeOpacity="0.28"
                      strokeWidth="0.55"
                    />
                    <g
                      stroke="#ef4444"
                      strokeOpacity="0.32"
                      strokeWidth="0.5"
                    >
                      <line
                        x1={cx - 2.8}
                        y1={cy - 15}
                        x2={cx - 2.8}
                        y2={cy - 17}
                      />
                      <line
                        x1={cx + 2.8}
                        y1={cy - 15}
                        x2={cx + 2.8}
                        y2={cy - 17}
                      />
                      <line
                        x1={cx - 2.8}
                        y1={cy + 15}
                        x2={cx - 2.8}
                        y2={cy + 17}
                      />
                      <line
                        x1={cx + 2.8}
                        y1={cy + 15}
                        x2={cx + 2.8}
                        y2={cy + 17}
                      />
                    </g>
                    <g
                      stroke="#ef4444"
                      strokeOpacity="0.32"
                      strokeWidth="0.45"
                      fill="none"
                    >
                      <path
                        d={`M ${cx - 4.5} ${cy - 1.5} H ${cx - 2} V ${cy - 3.5}`}
                      />
                      <path
                        d={`M ${cx + 4.5} ${cy - 1.5} H ${cx + 2} V ${cy - 3.5}`}
                      />
                      <path
                        d={`M ${cx - 4.5} ${cy + 1.5} H ${cx - 2} V ${cy + 3.5}`}
                      />
                      <path
                        d={`M ${cx + 4.5} ${cy + 1.5} H ${cx + 2} V ${cy + 3.5}`}
                      />
                    </g>
                    <circle
                      cx={cx}
                      cy={cy}
                      r="0.95"
                      fill="#ef4444"
                      fillOpacity="0.5"
                    />
                  </g>
                ))}

                {/* Neutral zone dots */}
                {NEUTRAL_DOTS.map(([nx, ny]) => (
                  <circle
                    key={`nd-${nx}-${ny}`}
                    cx={nx}
                    cy={ny}
                    r="0.95"
                    fill="#ef4444"
                    fillOpacity="0.45"
                  />
                ))}

                {/* Left flat-sided NHL crease & net (scoring team defending) */}
                <path
                  d="M 11 38.5 L 15.47 38.5 A 6 6 0 0 1 15.47 46.5 L 11 46.5 Z"
                  fill="#38bdf8"
                  fillOpacity="0.2"
                  stroke="#ef4444"
                  strokeOpacity="0.45"
                  strokeWidth="0.5"
                />
                <path
                  d="M 11 39.5 L 8.1 40.2 Q 7.4 42.5 8.1 44.8 L 11 45.5 Z"
                  fill="currentColor"
                  fillOpacity="0.08"
                  stroke="currentColor"
                  strokeOpacity="0.4"
                  strokeWidth="0.55"
                />

                {/* Right flat-sided NHL crease & net (attacked net!) */}
                <path
                  d="M 189 38.5 L 184.53 38.5 A 6 6 0 0 0 184.53 46.5 L 189 46.5 Z"
                  fill="#38bdf8"
                  fillOpacity="0.24"
                  stroke="#ef4444"
                  strokeOpacity="0.6"
                  strokeWidth="0.55"
                />
                <path
                  d="M 189 39.5 L 191.9 40.2 Q 192.6 42.5 191.9 44.8 L 189 45.5 Z"
                  fill={isGoalScored ? "#ef4444" : "currentColor"}
                  fillOpacity={isGoalScored ? 0.3 : 0.1}
                  stroke={isGoalScored ? "#ef4444" : "currentColor"}
                  strokeOpacity={isGoalScored ? 0.9 : 0.55}
                  strokeWidth="0.65"
                />

                {/* End-board team labels (defending net labels) */}
                <text
                  x="5.8"
                  y="42.5"
                  textAnchor="middle"
                  dominantBaseline="central"
                  transform="rotate(-90 5.8 42.5)"
                  className="fill-muted-foreground/45 text-[4px] font-bold tracking-widest"
                >
                  {model.scoringAbbrev}
                </text>
                <text
                  x="194.2"
                  y="42.5"
                  textAnchor="middle"
                  dominantBaseline="central"
                  transform="rotate(90 194.2 42.5)"
                  className="fill-muted-foreground/45 text-[4px] font-bold tracking-widest"
                >
                  {model.defendingAbbrev}
                </text>

                {/* Completed passing trajectory */}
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

                {/* Live puck comet trail */}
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

                {/* Shot release origin marker & shot vector */}
                {progress >= model.shotT && (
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

                {/* Goal Light Flash + Ripple when puck enters the net */}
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
                      {/* Highlight ring for puck carrier / hovered player / scorer celebration */}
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

                      {/* Player drop shadow */}
                      <circle
                        cx={p.x}
                        cy={p.y + 0.55}
                        r={radius}
                        fill="#000000"
                        fillOpacity="0.22"
                      />

                      {/* Player jersey circle (goalie gets subtle double-ring) */}
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={radius}
                        fill={fill}
                        stroke="#ffffff"
                        strokeWidth={isGoalie ? 1.15 : 0.85}
                        strokeDasharray={isGoalie ? "2.4 1.1" : undefined}
                      />

                      {/* Jersey Number */}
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

                {/* Floating Nameplate for Active Carrier / Hovered Player */}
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

                {/* Animated Puck */}
                <circle
                  cx={puck.x}
                  cy={puck.y}
                  r={isShotInFlight ? 1.9 : 1.75}
                  fill="#09090b"
                  stroke="#ffffff"
                  strokeWidth="0.75"
                />
              </g>
            </svg>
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
            <div className="flex items-center justify-between text-[10px] font-medium text-muted-foreground">
              <span>Build-up</span>
              <span>Shot Release</span>
              <span className="text-destructive/90">Goal</span>
            </div>
          </div>

          {/* On-Ice Matchup Bar (Hover any player to highlight them live on the rink!) */}
          <div className="grid grid-cols-1 gap-2 text-[11px] sm:grid-cols-2">
            <div className="rounded-lg border border-border/60 bg-card p-2.5">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-bold text-foreground">
                  <span
                    className="size-2.5 rounded-full"
                    style={{ backgroundColor: model.scoringColor }}
                  />
                  {model.scoringAbbrev} On Ice ({scoringTeamPlayers.length})
                </span>
                <span className="text-[10px] text-muted-foreground">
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
                      "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium transition-colors",
                      hoveredPlayerId === p.id
                        ? "border-amber-500 bg-amber-500/15 text-foreground"
                        : p.role === "scorer"
                          ? "border-primary/40 bg-primary/10 font-semibold text-foreground"
                          : "border-transparent bg-muted text-foreground hover:border-border hover:text-primary"
                    )}
                  >
                    <span className="text-[10px] font-bold text-muted-foreground tabular-nums">
                      #{p.sweaterNumber}
                    </span>
                    <span>{p.shortName}</span>
                    {p.role === "scorer" && (
                      <span className="rounded bg-primary px-1 text-[9px] font-bold text-primary-foreground">
                        G
                      </span>
                    )}
                    {(p.role === "assist1" || p.role === "assist2") && (
                      <span className="rounded bg-secondary px-1 text-[9px] font-bold text-foreground">
                        A
                      </span>
                    )}
                    {p.role === "goalie" && (
                      <span className="text-[9px] text-muted-foreground">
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
                <span className="text-[10px] text-muted-foreground">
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
                      "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium transition-colors",
                      hoveredPlayerId === p.id
                        ? "border-amber-500 bg-amber-500/15 text-foreground"
                        : "border-transparent bg-muted text-muted-foreground hover:border-border hover:text-foreground"
                    )}
                  >
                    <span className="text-[10px] font-bold tabular-nums">
                      #{p.sweaterNumber}
                    </span>
                    <span>{p.shortName}</span>
                    {p.role === "goalie" && (
                      <span className="rounded bg-background/70 px-1 text-[9px] font-semibold">
                        G
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            </div>
          </div>

          <p className="text-[10px] text-muted-foreground">
            Uses official NHL play-by-play event coordinates &amp; on-ice shift
            rosters; off-puck skating lanes are reconstructed. Hover any jersey
            to highlight.
          </p>
        </div>
      )}
    </div>
  );
}
