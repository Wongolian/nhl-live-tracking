import { describe, expect, it } from "vitest";
import { deriveSpecialTeamsAndGwg } from "@/lib/fantasy-scoring";
import {
  formatGaa,
  formatPct,
  formatPlusMinus,
  formatSavePct,
  formatSeasonLabel,
  formatSecondsToToi,
  parseToiSeconds,
} from "@/lib/formatters";
import {
  isShiftOnIceAtGoal,
  normalizeRinkCoordinates,
  parseSituationCode,
} from "@/lib/goal-replay-utils";
import type {
  NhlLandingResponse,
  NhlScheduleGame,
  NhlStandingsTeam,
} from "@/lib/nhl";
import {
  calculatePointsPace,
  calculateRemainingScheduleStrength,
  countBackToBacks,
  NHL_REGULAR_SEASON_GAMES,
  projectSeasonPace,
} from "@/lib/schedule-strength";

describe("Goal Replay Utilities", () => {
  it("parses valid 4-digit NHL situationCode strings accurately", () => {
    expect(parseSituationCode("1551")).toEqual({
      awayGoalies: 1,
      awaySkaters: 5,
      homeSkaters: 5,
      homeGoalies: 1,
    });
    expect(parseSituationCode("0651")).toEqual({
      awayGoalies: 0,
      awaySkaters: 6,
      homeSkaters: 5,
      homeGoalies: 1,
    });
    expect(parseSituationCode("1431")).toEqual({
      awayGoalies: 1,
      awaySkaters: 4,
      homeSkaters: 3,
      homeGoalies: 1,
    });
    expect(parseSituationCode("")).toBeNull();
    expect(parseSituationCode("abc")).toBeNull();
    expect(parseSituationCode(undefined)).toBeNull();
  });

  it("enforces exact NHL shift-chart boundary rules at goal timestamps", () => {
    // Player on ice from 0:00 to 0:23 when goal is scored at 0:23 -> INCLUDED
    expect(isShiftOnIceAtGoal(0, 23, 23)).toBe(true);
    // Player starting post-goal faceoff shift at 0:23 -> EXCLUDED
    expect(isShiftOnIceAtGoal(23, 65, 23)).toBe(false);
    // Player who changed off 1 second before the goal -> EXCLUDED
    expect(isShiftOnIceAtGoal(0, 22, 23)).toBe(false);
    // Player whose shift spans across the goal -> INCLUDED
    expect(isShiftOnIceAtGoal(10, 45, 23)).toBe(true);
    // Edge case: goal at 0:00
    expect(isShiftOnIceAtGoal(0, 30, 0)).toBe(true);
    expect(isShiftOnIceAtGoal(1, 30, 0)).toBe(false);
  });

  it("normalizes rink coordinates so the scoring team always attacks right", () => {
    // Already attacking right (rawX = +75, rawY = +10)
    expect(normalizeRinkCoordinates(75, 10, false)).toEqual({
      x: 175,
      y: 32.5,
    });
    // Attacking left (rawX = -75, rawY = -10) -> flipped to right
    expect(normalizeRinkCoordinates(-75, -10, true)).toEqual({
      x: 175,
      y: 32.5,
    });
    // Clamps extreme coordinates safely inside SVG rink bounds
    expect(normalizeRinkCoordinates(120, 60, false)).toEqual({ x: 194, y: 6 });
  });
});

describe("Playoff Pace & Strength of Schedule", () => {
  it("projects 84-game points and skater stat pace accurately", () => {
    expect(NHL_REGULAR_SEASON_GAMES).toBe(84);
    expect(calculatePointsPace(42, 42)).toBe(84);
    expect(calculatePointsPace(60, 40)).toBe(126);
    expect(projectSeasonPace(20, 33)).toBe(51);
    expect(calculatePointsPace(10, 0)).toBeNull();
    expect(calculatePointsPace(null, 30)).toBeNull();
  });

  it("counts consecutive calendar day back-to-backs", () => {
    expect(
      countBackToBacks([
        "2026-12-10",
        "2026-12-11",
        "2026-12-14",
        "2026-12-15",
        "2026-12-15", // duplicate should not double count
      ])
    ).toBe(2);
    expect(countBackToBacks(["2026-12-10", "2026-12-12"])).toBe(0);
  });

  it("calculates remaining SOS, splits, and playoff-pace opponents", () => {
    const mockStandings = [
      {
        teamAbbrev: { default: "COL" },
        gamesPlayed: 30,
        points: 45,
        pointPctg: 0.75,
      },
      {
        teamAbbrev: { default: "SJS" },
        gamesPlayed: 30,
        points: 21,
        pointPctg: 0.35,
      },
    ] as NhlStandingsTeam[];

    const mockGames = [
      {
        id: 1,
        gameType: 2,
        gameDate: "2026-12-01",
        gameState: "FINAL",
        awayTeam: { abbrev: "EDM" },
        homeTeam: { abbrev: "COL" },
      },
      {
        id: 2,
        gameType: 2,
        gameDate: "2026-12-15",
        gameState: "FUT",
        awayTeam: { abbrev: "COL" },
        homeTeam: { abbrev: "EDM" },
      },
      {
        id: 3,
        gameType: 2,
        gameDate: "2026-12-16",
        gameState: "FUT",
        awayTeam: { abbrev: "EDM" },
        homeTeam: { abbrev: "SJS" },
      },
      {
        id: 4,
        gameType: 1, // preseason ignored
        gameDate: "2026-09-20",
        gameState: "FUT",
        awayTeam: { abbrev: "EDM" },
        homeTeam: { abbrev: "COL" },
      },
    ] as NhlScheduleGame[];

    const summary = calculateRemainingScheduleStrength(
      "EDM",
      mockGames,
      mockStandings
    );

    expect(summary.remainingGames).toBe(2);
    expect(summary.remainingHome).toBe(1);
    expect(summary.remainingAway).toBe(1);
    expect(summary.backToBacks).toBe(1);
    expect(summary.gamesVsPlayoffPace).toBe(1);
    expect(summary.avgOppPointsPct).toBeCloseTo(0.55, 4);
    expect(summary.sosTier).toBe("Average");
  });
});

describe("Core Formatters", () => {
  it("formats goalie SV%, GAA, +/-, TOI, percentages, and seasons", () => {
    expect(formatSavePct(0.9234)).toBe(".923");
    expect(formatSavePct(1)).toBe("1.000");
    expect(formatSavePct(0.9, 0)).toBe("—");
    expect(formatGaa(2.145)).toBe("2.15");
    expect(formatPlusMinus(7)).toBe("+7");
    expect(formatPlusMinus(-3)).toBe("-3");
    expect(parseToiSeconds("18:34")).toBe(1114);
    expect(formatSecondsToToi(1114)).toBe("18:34");
    expect(formatPct(0.419)).toBe("41.9%");
    expect(formatSeasonLabel(20252026)).toBe("2025–26");
  });
});

describe("Fantasy Special Teams & GWG Derivation", () => {
  it("derives PPG, PPA, PPP, SHG, SHA, and exact GWG on finished 4-2 games", () => {
    const landing = {
      id: 2026020500,
      gameState: "FINAL",
      gameOutcome: { lastPeriodType: "REG" },
      awayTeam: { abbrev: "EDM", score: 4 },
      homeTeam: { abbrev: "BUF", score: 2 },
      summary: {
        scoring: [
          {
            periodDescriptor: { number: 1, periodType: "REG" },
            goals: [
              // 1-0 EDM (PP)
              {
                playerId: 97,
                teamAbbrev: { default: "EDM" },
                strength: "pp",
                assists: [{ playerId: 29 }, { playerId: 2 }],
              },
              // 1-1 BUF (EV)
              {
                playerId: 72,
                teamAbbrev: { default: "BUF" },
                strength: "ev",
                assists: [],
              },
            ],
          },
          {
            periodDescriptor: { number: 2, periodType: "REG" },
            goals: [
              // 2-1 EDM (SH)
              {
                playerId: 93,
                teamAbbrev: { default: "EDM" },
                strength: "sh",
                assists: [{ playerId: 25 }],
              },
              // 3-1 EDM -> winning team's 3rd goal in 4-2 win = GWG!
              {
                playerId: 18,
                teamAbbrev: { default: "EDM" },
                strength: "ev",
                assists: [{ playerId: 97 }],
              },
            ],
          },
          {
            periodDescriptor: { number: 3, periodType: "REG" },
            goals: [
              // 3-2 BUF (EV)
              {
                playerId: 72,
                teamAbbrev: { default: "BUF" },
                strength: "ev",
                assists: [],
              },
              // 4-2 EDM empty-net (EV) -> 4th goal is NOT the GWG
              {
                playerId: 29,
                teamAbbrev: { default: "EDM" },
                strength: "ev",
                assists: [],
              },
            ],
          },
        ],
      },
    } as unknown as NhlLandingResponse;

    const map = deriveSpecialTeamsAndGwg(landing);
    expect(map.get(97)).toEqual({
      ppg: 1,
      ppa: 0,
      ppp: 1,
      shg: 0,
      sha: 0,
      gwg: 0,
    });
    expect(map.get(29)).toEqual({
      ppg: 0,
      ppa: 1,
      ppp: 1,
      shg: 0,
      sha: 0,
      gwg: 0,
    });
    expect(map.get(2)).toEqual({
      ppg: 0,
      ppa: 1,
      ppp: 1,
      shg: 0,
      sha: 0,
      gwg: 0,
    });
    expect(map.get(93)).toEqual({
      ppg: 0,
      ppa: 0,
      ppp: 0,
      shg: 1,
      sha: 0,
      gwg: 0,
    });
    expect(map.get(25)).toEqual({
      ppg: 0,
      ppa: 0,
      ppp: 0,
      shg: 0,
      sha: 1,
      gwg: 0,
    });
    expect(map.get(18)).toEqual({
      ppg: 0,
      ppa: 0,
      ppp: 0,
      shg: 0,
      sha: 0,
      gwg: 1,
    });
  });

  it("ignores shootout blocks and does not award GWG on live or shootout games", () => {
    const soLanding = {
      id: 2026020501,
      gameState: "OFF",
      gameOutcome: { lastPeriodType: "SO" },
      awayTeam: { abbrev: "EDM", score: 3 },
      homeTeam: { abbrev: "COL", score: 2 },
      summary: {
        scoring: [
          {
            periodDescriptor: { number: 1, periodType: "REG" },
            goals: [
              {
                playerId: 97,
                teamAbbrev: { default: "EDM" },
                strength: "pp",
                assists: [],
              },
            ],
          },
          {
            periodDescriptor: { number: 5, periodType: "SO" },
            goals: [
              {
                playerId: 29,
                teamAbbrev: { default: "EDM" },
                strength: "pp",
                assists: [],
              },
            ],
          },
        ],
      },
    } as unknown as NhlLandingResponse;

    const soMap = deriveSpecialTeamsAndGwg(soLanding);
    expect(soMap.get(97)).toEqual({
      ppg: 1,
      ppa: 0,
      ppp: 1,
      shg: 0,
      sha: 0,
      gwg: 0,
    });
    expect(soMap.get(29)).toBeUndefined();

    const liveLanding = {
      id: 2026020502,
      gameState: "LIVE",
      awayTeam: { abbrev: "EDM", score: 2 },
      homeTeam: { abbrev: "COL", score: 0 },
      summary: {
        scoring: [
          {
            periodDescriptor: { number: 1, periodType: "REG" },
            goals: [
              {
                playerId: 97,
                teamAbbrev: { default: "EDM" },
                strength: "ev",
                assists: [],
              },
            ],
          },
        ],
      },
    } as unknown as NhlLandingResponse;

    const liveMap = deriveSpecialTeamsAndGwg(liveLanding);
    expect(liveMap.get(97)).toBeUndefined();
  });
});
