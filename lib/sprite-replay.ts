export interface RawSpriteEntity {
  id: number;
  playerId: number | string;
  x: number;
  y: number;
  sweaterNumber: number | string;
  teamId: number | string;
  teamAbbrev: string;
}

export interface RawSpriteFrame {
  timeStamp: number;
  onIce: Record<string, RawSpriteEntity>;
}

export interface SpritePlayerFramePos {
  key: string;
  playerId: number;
  sweaterNumber: string;
  teamAbbrev: string;
  x: number; // 0..200 NHL rink feet
  y: number; // 0..85 NHL rink feet
}

export interface SpriteReplayFrame {
  timeStamp: number;
  puck: { x: number; y: number } | null;
  players: Record<string, SpritePlayerFramePos>;
}

export interface ParsedSpriteReplay {
  frames: SpriteReplayFrame[];
  durationMs: number;
  goalT: number;
  flipped: boolean;
  playerRoster: {
    key: string;
    playerId: number;
    sweaterNumber: string;
    teamAbbrev: string;
  }[];
}

const RINK_INCHES_X = 2400; // 200 ft * 12 in
const RINK_INCHES_Y = 1020; // 85 ft * 12 in

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function toRinkFeet(
  rawX: number,
  rawY: number,
  flip: boolean
): { x: number; y: number } {
  const ftX = (rawX / RINK_INCHES_X) * 200;
  const ftY = (rawY / RINK_INCHES_Y) * 85;
  const x = flip ? 200 - ftX : ftX;
  const y = flip ? 85 - ftY : ftY;
  return {
    x: clamp(x, 1.5, 198.5),
    y: clamp(y, 1.5, 83.5),
  };
}

/**
 * Parses an NHL optical-tracking sprite JSON array (10fps frames in rink inches)
 * into normalized 200x85 ft coordinates with the scoring play attacking right.
 */
export function parseSpriteReplayJson(raw: unknown): ParsedSpriteReplay | null {
  if (!Array.isArray(raw) || raw.length < 2) return null;

  const validRaw: RawSpriteFrame[] = [];
  for (const entry of raw) {
    if (
      entry &&
      typeof entry === "object" &&
      typeof (entry as RawSpriteFrame).timeStamp === "number" &&
      (entry as RawSpriteFrame).onIce &&
      typeof (entry as RawSpriteFrame).onIce === "object"
    ) {
      validRaw.push(entry as RawSpriteFrame);
    }
  }
  if (validRaw.length < 2) return null;

  // Determine whether the puck finishes in the left net (x < 1200 in) so we can
  // standardize attack direction to left-to-right (matching our rink SVG).
  const tailSlice = validRaw.slice(-Math.min(15, validRaw.length));
  let sumTailPuckX = 0;
  let tailCount = 0;
  for (const f of tailSlice) {
    const puckEntity = f.onIce["1"];
    if (puckEntity && typeof puckEntity.x === "number") {
      sumTailPuckX += puckEntity.x;
      tailCount += 1;
    }
  }
  const flip = tailCount > 0 && sumTailPuckX / tailCount < RINK_INCHES_X / 2;

  const rosterMap = new Map<
    string,
    { key: string; playerId: number; sweaterNumber: string; teamAbbrev: string }
  >();
  const frames: SpriteReplayFrame[] = [];

  for (const rf of validRaw) {
    let puck: { x: number; y: number } | null = null;
    const players: Record<string, SpritePlayerFramePos> = {};

    for (const [key, ent] of Object.entries(rf.onIce)) {
      if (!ent || typeof ent.x !== "number" || typeof ent.y !== "number") {
        continue;
      }
      const pos = toRinkFeet(ent.x, ent.y, flip);
      const isPuck =
        key === "1" ||
        ent.id === 1 ||
        ent.playerId === "" ||
        ent.teamAbbrev === "";
      if (isPuck) {
        puck = pos;
        continue;
      }

      const playerId = Number(ent.playerId);
      if (!Number.isFinite(playerId) || playerId <= 0) continue;
      const sweaterNumber = String(ent.sweaterNumber ?? "");
      const teamAbbrev = String(ent.teamAbbrev ?? "").toUpperCase();

      players[key] = {
        key,
        playerId,
        sweaterNumber,
        teamAbbrev,
        x: pos.x,
        y: pos.y,
      };

      if (!rosterMap.has(key)) {
        rosterMap.set(key, { key, playerId, sweaterNumber, teamAbbrev });
      }
    }

    frames.push({
      timeStamp: rf.timeStamp,
      puck,
      players,
    });
  }

  // Detect goal moment: first frame in the second half where puck crosses goal line (x >= 188.5)
  let goalFrameIdx = Math.floor(frames.length * 0.85);
  const searchStart = Math.floor(frames.length * 0.35);
  for (let i = searchStart; i < frames.length; i++) {
    const p = frames[i].puck;
    if (p && p.x >= 188.5 && p.y >= 38 && p.y <= 47) {
      goalFrameIdx = i;
      break;
    }
  }
  const goalT = clamp(goalFrameIdx / (frames.length - 1), 0.1, 0.96);

  // NHL timestamps are in deciseconds (10fps), so span * 100ms gives real duration
  const tsSpan =
    frames[frames.length - 1].timeStamp - frames[0].timeStamp;
  const durationMs =
    tsSpan > 0 ? clamp(tsSpan * 100, 3500, 18000) : frames.length * 100;

  return {
    frames,
    durationMs,
    goalT,
    flipped: flip,
    playerRoster: Array.from(rosterMap.values()),
  };
}

export interface SampledSpriteState {
  puck: { x: number; y: number };
  trailPoints: string[];
  players: SpritePlayerFramePos[];
  isGoalScored: boolean;
  frameIndex: number;
  totalFrames: number;
}

/**
 * Smoothly interpolates a 10fps ParsedSpriteReplay at normalized progress [0..1].
 */
export function sampleSpriteReplay(
  replay: ParsedSpriteReplay,
  progress: number
): SampledSpriteState {
  const { frames } = replay;
  const maxIdx = frames.length - 1;
  const clamped = clamp(progress, 0, 1);
  const exactIdx = clamped * maxIdx;
  const i0 = Math.floor(exactIdx);
  const i1 = Math.min(maxIdx, i0 + 1);
  const alpha = exactIdx - i0;

  const f0 = frames[i0];
  const f1 = frames[i1];

  const p0 = f0.puck ?? f1.puck ?? { x: 100, y: 42.5 };
  const p1 = f1.puck ?? p0;
  const puck = {
    x: p0.x + (p1.x - p0.x) * alpha,
    y: p0.y + (p1.y - p0.y) * alpha,
  };

  // Build recent puck trail (last 10 frames)
  const trailPoints: string[] = [];
  const startTrail = Math.max(0, i0 - 10);
  for (let i = startTrail; i <= i0; i++) {
    const pt = frames[i].puck;
    if (pt) trailPoints.push(`${pt.x.toFixed(1)},${pt.y.toFixed(1)}`);
  }
  trailPoints.push(`${puck.x.toFixed(1)},${puck.y.toFixed(1)}`);

  // Interpolate every on-ice player present in f0
  const players: SpritePlayerFramePos[] = [];
  for (const [key, pl0] of Object.entries(f0.players)) {
    const pl1 = f1.players[key];
    if (pl1) {
      players.push({
        ...pl0,
        x: pl0.x + (pl1.x - pl0.x) * alpha,
        y: pl0.y + (pl1.y - pl0.y) * alpha,
      });
    } else {
      players.push(pl0);
    }
  }

  return {
    puck,
    trailPoints,
    players,
    isGoalScored: clamped >= replay.goalT,
    frameIndex: i0,
    totalFrames: frames.length,
  };
}

/**
 * Builds the official NHL sprite JSON URL for a game & event ID.
 */
export function buildNhlSpriteUrl(
  gameId: string | number | undefined,
  eventId: number | undefined
): string | null {
  if (!gameId || !eventId) return null;
  const gid = String(gameId);
  if (gid.length < 4) return null;
  const startYear = Number(gid.slice(0, 4));
  if (!Number.isFinite(startYear)) return null;
  const season = `${startYear}${startYear + 1}`;
  return `https://wsr.nhle.com/sprites/${season}/${gid}/ev${eventId}.json`;
}
