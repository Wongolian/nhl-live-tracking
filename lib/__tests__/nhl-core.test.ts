import { describe, expect, it } from "vitest";
import { normalizeEspnTeamAbbrev } from "@/lib/espn/nhl";
import {
  calculateShotExpectedGoal,
  computeShotGeometry,
} from "@/lib/expected-goals";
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
  formatPeriodLabel,
  getGameStatusLabel,
} from "@/lib/gameStatus";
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
  getCurrentNhlSeasonId,
  getDefaultEspnSeasonYear,
  getDefaultPlayoffYear,
  NHL_REGULAR_SEASON_GAMES,
  projectSeasonPace,
  shouldShowPlayerPace,
} from "@/lib/schedule-strength";
import {
  getAllTeams,
  getDistinctTeamBarColors,
  getTeamBarColor,
} from "@/lib/teams";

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

    const dec2026 = new Date("2026-12-11T00:00:00Z");
    expect(getCurrentNhlSeasonId(dec2026)).toBe(20262027);
    expect(shouldShowPlayerPace(true, 20262027, 33, dec2026)).toBe(true);
    expect(shouldShowPlayerPace(false, 20262027, 33, dec2026)).toBe(false);
    expect(shouldShowPlayerPace(true, 20242025, 50, dec2026)).toBe(false);
    expect(shouldShowPlayerPace(true, 20262027, 84, dec2026)).toBe(false);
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

describe("Expected Goals (xGF) Model", () => {
  it("computes shot distance and angle symmetrically for both ends of the ice", () => {
    const rightEnd = computeShotGeometry(79, 0);
    const leftEnd = computeShotGeometry(-79, 0);
    expect(rightEnd.distanceFt).toBeCloseTo(10, 4);
    expect(rightEnd.angleDeg).toBeCloseTo(0, 4);
    expect(leftEnd).toEqual(rightEnd);
  });

  it("ranks high-danger slot rebounds above point slap shots and ignores blocked shots", () => {
    const blocked = calculateShotExpectedGoal({
      xCoord: 75,
      yCoord: 5,
      shotType: "wrist",
      typeDescKey: "blocked-shot",
    });
    expect(blocked).toBe(0);

    const slotRebound = calculateShotExpectedGoal({
      xCoord: 80,
      yCoord: 2,
      shotType: "tip-in",
      typeDescKey: "shot-on-goal",
      isRebound: true,
    });
    const pointSlap = calculateShotExpectedGoal({
      xCoord: 34,
      yCoord: 20,
      shotType: "slap",
      typeDescKey: "shot-on-goal",
    });
    const emptyNet = calculateShotExpectedGoal({
      xCoord: 75,
      yCoord: 0,
      shotType: "wrist",
      typeDescKey: "goal",
      isEmptyNet: true,
    });

    expect(slotRebound).toBeGreaterThan(0.25);
    expect(pointSlap).toBeLessThan(0.05);
    expect(slotRebound).toBeGreaterThan(pointSlap * 5);
    expect(emptyNet).toBeGreaterThan(0.7);
  });
});

describe("ESPN Team Normalization", () => {
  it("maps ESPN abbreviations and accented/relocated names to canonical NHL codes", () => {
    expect(normalizeEspnTeamAbbrev("TB")).toBe("TBL");
    expect(normalizeEspnTeamAbbrev("LA")).toBe("LAK");
    expect(normalizeEspnTeamAbbrev("SJ")).toBe("SJS");
    expect(normalizeEspnTeamAbbrev("NJ")).toBe("NJD");
    expect(normalizeEspnTeamAbbrev("UTAH")).toBe("UTA");
    expect(normalizeEspnTeamAbbrev(null, "Montreal Canadiens")).toBe("MTL");
    expect(normalizeEspnTeamAbbrev(null, "Utah Mammoth")).toBe("UTA");
    expect(normalizeEspnTeamAbbrev(null, "St. Louis Blues")).toBe("STL");
  });
});

describe("Period Labels, Team Colors & Season Helpers", () => {
  it("formats regular season OT/SO and playoff multi-OT labels accurately", () => {
    expect(formatPeriodLabel({ number: 4, periodType: "OT" })).toBe("OT");
    expect(formatPeriodLabel({ number: 5, periodType: "SO" })).toBe("SO");
    expect(formatPeriodLabel({ number: 5, periodType: "OT" })).toBe("2OT");
    expect(formatPeriodLabel({ number: 6, periodType: "OT" }, null, "long")).toBe(
      "3OT"
    );

    expect(
      getGameStatusLabel({
        gameState: "LIVE",
        period: 5,
        periodDescriptor: { number: 5, periodType: "OT" },
        clock: { timeRemaining: "08:15", running: true, inIntermission: false },
      })
    ).toBe("08:15 2OT");
  });

  it("returns a fresh copy from getAllTeams() so sorting does not mutate NHL_TEAMS", () => {
    const firstOrder = getAllTeams().map((t) => t.abbrev);
    const sorted = getAllTeams().sort((a, b) =>
      a.fullName.localeCompare(b.fullName)
    );
    expect(sorted[0].abbrev).toBe("ANA");
    expect(getAllTeams().map((t) => t.abbrev)).toEqual(firstOrder);
  });

  it("separates lookalike team colors and protects dark-mode contrast", () => {
    expect(getTeamBarColor("LAK", true)).toBe("#A2AAAD");
    expect(getTeamBarColor("SEA", true)).toBe("#99D9D9");

    const [torColor, tblColor] = getDistinctTeamBarColors("TOR", "TBL", false);
    expect(torColor.toLowerCase()).not.toBe(tblColor.toLowerCase());

    const [cgyColor, detColor] = getDistinctTeamBarColors("CGY", "DET", true);
    expect(cgyColor.toLowerCase()).not.toBe(detColor.toLowerCase());
  });

  it("supports explicit ratio and percent modes in formatPct", () => {
    expect(formatPct(0.8, 1, "percent")).toBe("0.8%");
    expect(formatPct(0.08, 1, "ratio")).toBe("8.0%");
    expect(formatPct(14.5, 1, "auto")).toBe("14.5%");
  });

  it("derives default playoff and ESPN season years dynamically", () => {
    expect(getDefaultPlayoffYear(new Date("2026-12-11T00:00:00Z"))).toBe(2026);
    expect(getDefaultPlayoffYear(new Date("2027-02-15T00:00:00Z"))).toBe(2026);
    expect(getDefaultPlayoffYear(new Date("2027-04-20T00:00:00Z"))).toBe(2027);
    expect(getDefaultEspnSeasonYear(new Date("2026-12-11T00:00:00Z"))).toBe(
      2027
    );
  });
});
