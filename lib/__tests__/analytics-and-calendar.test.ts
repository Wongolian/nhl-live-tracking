import { describe, expect, it } from "vitest";
import {
  buildMonthCalendarCells,
  summarizeMonthRecord,
} from "@/lib/calendar-utils";
import {
  BUILTIN_GLOSSARY,
  normalizeGlossaryPayload,
} from "@/lib/nhl/glossary";
import { computeMetricRank } from "@/lib/nhl/team-analytics";
import type { NhlScheduleGame } from "@/lib/nhl/types";

describe("calendar-utils", () => {
  const sampleGames: NhlScheduleGame[] = [
    {
      id: 2026020401,
      gameDate: "2026-12-01",
      gameState: "OFF",
      gameOutcome: { lastPeriodType: "REG" },
      awayTeam: { id: 1, abbrev: "NJD", score: 2 },
      homeTeam: { id: 3, abbrev: "NYR", score: 4 },
    },
    {
      id: 2026020415,
      gameDate: "2026-12-03",
      gameState: "FINAL",
      gameOutcome: { lastPeriodType: "OT" },
      awayTeam: { id: 3, abbrev: "NYR", score: 2 },
      homeTeam: { id: 6, abbrev: "BOS", score: 3 },
    },
    {
      id: 2026020430,
      gameDate: "2026-12-05",
      gameState: "OFF",
      gameOutcome: { lastPeriodType: "REG" },
      awayTeam: { id: 3, abbrev: "NYR", score: 1 },
      homeTeam: { id: 4, abbrev: "PHI", score: 5 },
    },
    {
      id: 2026020500,
      gameDate: "2026-12-15",
      gameState: "FUT",
      awayTeam: { id: 5, abbrev: "PIT" },
      homeTeam: { id: 3, abbrev: "NYR" },
    },
  ];

  it("builds 7-column calendar cells aligned to weekday for 2026-12", () => {
    const cells = buildMonthCalendarCells("2026-12", sampleGames);
    // Dec 1, 2026 is Tuesday (index 2 -> 2 leading blanks)
    expect(cells.length % 7).toBe(0);
    expect(cells[0]?.date).toBeNull();
    expect(cells[1]?.date).toBeNull();
    expect(cells[2]?.date).toBe("2026-12-01");
    expect(cells[2]?.dayNumber).toBe(1);
    expect(cells[2]?.games).toHaveLength(1);
    expect(cells[2]?.games[0]?.id).toBe(2026020401);
  });

  it("summarizes completed W-L-OTL record and Home/Away counts", () => {
    const summary = summarizeMonthRecord("NYR", sampleGames);
    expect(summary).toEqual({
      gp: 3,
      wins: 1,
      losses: 1,
      otLosses: 1,
      homeGames: 2,
      awayGames: 2,
    });
  });
});

describe("computeMetricRank", () => {
  const sample = [
    { teamId: 1, value: 3.4 },
    { teamId: 2, value: 2.9 },
    { teamId: 3, value: 3.8 },
    { teamId: 4, value: 2.5 },
  ];

  it("ranks higher-is-better metrics descending", () => {
    const res = computeMetricRank(sample, 1, true);
    expect(res).not.toBeNull();
    expect(res?.rank).toBe(2);
    expect(res?.totalTeams).toBe(4);
    expect(res?.value).toBe(3.4);
    expect(res?.leagueAvg).toBeCloseTo(3.15, 5);
  });

  it("ranks lower-is-better metrics ascending (e.g. GA/GP)", () => {
    const res = computeMetricRank(sample, 4, false);
    expect(res).not.toBeNull();
    expect(res?.rank).toBe(1);
    expect(res?.value).toBe(2.5);
  });
});

describe("normalizeGlossaryPayload", () => {
  it("merges upstream REST glossary rows with BUILTIN_GLOSSARY", () => {
    const merged = normalizeGlossaryPayload({
      data: [
        {
          abbreviation: "XYZ",
          fullName: "Custom Stat",
          definition: "Official NHL definition for XYZ.",
        },
        {
          abbreviation: "GP",
          fullName: "Override Attempt",
          definition: "Should preserve built-in concise GP definition.",
        },
      ],
    });

    expect(merged.XYZ).toEqual({
      label: "Custom Stat",
      definition: "Official NHL definition for XYZ.",
    });
    expect(merged.GP).toEqual(BUILTIN_GLOSSARY.GP);
  });
});
