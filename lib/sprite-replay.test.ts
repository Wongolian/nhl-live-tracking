import { describe, expect, it } from "vitest";
import {
  buildNhlSpriteUrl,
  parseSpriteReplayJson,
  sampleSpriteReplay,
} from "./sprite-replay";

const SAMPLE_FRAMES = [
  {
    timeStamp: 17969477179,
    onIce: {
      "22097": {
        id: 22097,
        playerId: 8478402,
        x: 1146.4938,
        y: 121.9573,
        sweaterNumber: 97,
        teamId: 22,
        teamAbbrev: "EDM",
      },
      "7092": {
        id: 7092,
        playerId: 8481551,
        x: 140.2096,
        y: 516.4214,
        sweaterNumber: 92,
        teamId: 7,
        teamAbbrev: "BUF",
      },
      "1": {
        id: 1,
        playerId: "",
        x: 1453.6358,
        y: 429.0859,
        sweaterNumber: "",
        teamId: "",
        teamAbbrev: "",
      },
    },
  },
  {
    timeStamp: 17969477280,
    onIce: {
      "22097": {
        id: 22097,
        playerId: 8478402,
        x: 188.4087,
        y: 443.5079,
        sweaterNumber: 97,
        teamId: 22,
        teamAbbrev: "EDM",
      },
      "7092": {
        id: 7092,
        playerId: 8481551,
        x: 174.1869,
        y: 494.3187,
        sweaterNumber: 92,
        teamId: 7,
        teamAbbrev: "BUF",
      },
      "1": {
        id: 1,
        playerId: "",
        x: 103.4373,
        y: 542.6693,
        sweaterNumber: "",
        teamId: "",
        teamAbbrev: "",
      },
    },
  },
];

describe("sprite-replay", () => {
  it("parses NHL sprite JSON, auto-flips left-net goals to attack right, and interpolates", () => {
    const parsed = parseSpriteReplayJson(SAMPLE_FRAMES);
    expect(parsed).not.toBeNull();
    expect(parsed!.flipped).toBe(true);
    expect(parsed!.frames).toHaveLength(2);
    expect(parsed!.playerRoster).toHaveLength(2);

    // At progress = 1, puck was at x=103.4373 in (~8.62 ft), flipped -> ~191.38 ft (inside right net!)
    const end = sampleSpriteReplay(parsed!, 1);
    expect(end.puck.x).toBeGreaterThan(189);
    expect(end.isGoalScored).toBe(true);

    // Midpoint interpolation is strictly between start and end
    const mid = sampleSpriteReplay(parsed!, 0.5);
    const start = sampleSpriteReplay(parsed!, 0);
    expect(mid.puck.x).toBeGreaterThan(start.puck.x);
    expect(mid.puck.x).toBeLessThan(end.puck.x);
    expect(mid.players).toHaveLength(2);
  });

  it("rejects malformed input", () => {
    expect(parseSpriteReplayJson(null)).toBeNull();
    expect(parseSpriteReplayJson([])).toBeNull();
    expect(parseSpriteReplayJson([{ foo: "bar" }])).toBeNull();
  });

  it("builds official NHL sprite URL from gameId and eventId", () => {
    expect(buildNhlSpriteUrl(2026020499, 56)).toBe(
      "https://wsr.nhle.com/sprites/20262027/2026020499/ev56.json"
    );
    expect(buildNhlSpriteUrl(undefined, 56)).toBeNull();
  });
});
