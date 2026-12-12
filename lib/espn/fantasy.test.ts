import { describe, expect, it } from "vitest";
import {
  calculateGoalieFantasyPoints,
  calculateSkaterFantasyPoints,
  DEFAULT_FANTASY_WEIGHTS,
} from "@/lib/fantasy-scoring";
import { formatEspnStatValue, parseEspnFantasyLeague } from "./fantasy";

const MOCK_ESPN_LEAGUE = {
  id: 987654,
  seasonId: 2027,
  scoringPeriodId: 42,
  status: { currentMatchupPeriod: 9 },
  settings: {
    name: "Ice Kings League",
    scoringSettings: {
      scoringType: "H2H_CATEGORY",
      scoringItems: [
        { statId: 13 }, // G
        { statId: 14 }, // A
        { statId: 38 }, // PPP
        { statId: 29 }, // SOG
        { statId: 31 }, // HIT
        { statId: 32 }, // BLK
        { statId: 10, isReverseItem: true }, // GAA (lower is better)
      ],
    },
  },
  teams: [
    {
      id: 1,
      abbrev: "EDM97",
      name: "McDavid's Flyers",
      playoffSeed: 1,
      record: {
        overall: { wins: 6, losses: 2, ties: 0, percentage: 0.75, pointsFor: 420 },
      },
      roster: {
        entries: [
          {
            lineupSlotId: 0,
            playerPoolEntry: {
              player: {
                id: 3895074,
                fullName: "Connor McDavid",
                proTeamId: 6,
                defaultPositionId: 1,
                injured: false,
                injuryStatus: "ACTIVE",
                ownership: { percentOwned: 99.9 },
                stats: [
                  {
                    seasonId: 2027,
                    statSourceId: 0,
                    statSplitTypeId: 0,
                    stats: { "13": 21, "14": 39, "29": 115, "31": 22, "32": 14 },
                  },
                ],
              },
            },
          },
          {
            lineupSlotId: 8,
            playerPoolEntry: {
              player: {
                id: 12345,
                fullName: "Injured Skater",
                proTeamId: 129764,
                defaultPositionId: 4,
                injured: true,
                injuryStatus: "IR",
              },
            },
          },
        ],
      },
    },
    {
      id: 2,
      abbrev: "AVS",
      name: "Avalanche Squad",
      playoffSeed: 2,
      record: {
        overall: { wins: 5, losses: 3, ties: 0, percentage: 0.625, pointsFor: 390 },
      },
      roster: { entries: [] },
    },
  ],
  schedule: [
    {
      matchupPeriodId: 9,
      home: {
        teamId: 1,
        cumulativeScore: {
          scoreByStat: {
            "13": { score: 12 },
            "14": { score: 18 },
            "10": { score: 2.15 },
          },
        },
      },
      away: {
        teamId: 2,
        cumulativeScore: {
          scoreByStat: {
            "13": { score: 10 },
            "14": { score: 22 },
            "10": { score: 2.85 },
          },
        },
      },
    },
  ],
};

describe("espn/fantasy parser", () => {
  it("parses league metadata, rosters, NHL team abbrevs, and watchlist categories", () => {
    const parsed = parseEspnFantasyLeague(MOCK_ESPN_LEAGUE, "987654", 2027);
    expect(parsed).not.toBeNull();
    expect(parsed!.name).toBe("Ice Kings League");
    expect(parsed!.isCategoryLeague).toBe(true);
    expect(parsed!.currentMatchupPeriod).toBe(9);
    expect(parsed!.watchlistCategories).toEqual([
      "goals",
      "assists",
      "ppp",
      "sog",
      "hits",
      "blockedShots",
    ]);

    const team1 = parsed!.teams[0];
    expect(team1.roster).toHaveLength(2);
    expect(team1.roster[0].nhlTeamAbbrev).toBe("EDM");
    expect(team1.roster[0].slotGroup).toBe("active");
    expect(team1.roster[1].nhlTeamAbbrev).toBe("UTA");
    expect(team1.roster[1].slotGroup).toBe("ir");
    expect(team1.roster[1].injuryStatus).toBe("IR");
  });

  it("evaluates H2H categories including lower-is-better GAA", () => {
    const parsed = parseEspnFantasyLeague(MOCK_ESPN_LEAGUE, "987654", 2027)!;
    expect(parsed.currentMatchups).toHaveLength(1);
    const m = parsed.currentMatchups[0];

    const gRow = m.categories.find((c) => c.statId === "13")!;
    const aRow = m.categories.find((c) => c.statId === "14")!;
    const gaaRow = m.categories.find((c) => c.statId === "10")!;

    expect(gRow.leader).toBe("home"); // 12 > 10
    expect(aRow.leader).toBe("away"); // 18 < 22
    expect(gaaRow.leader).toBe("home"); // 2.15 < 2.85 (lower is better!)
    expect(m.homeCatWins).toBe(2);
    expect(m.awayCatWins).toBe(1);
  });

  it("formats ESPN stat values cleanly", () => {
    expect(formatEspnStatValue(2.154, 2)).toBe("2.15");
    expect(formatEspnStatValue(0.9184, 3)).toBe(".918");
    expect(formatEspnStatValue(14, 0)).toBe("14");
  });

  it("parses season-long TOTAL_SEASON_POINTS leagues cleanly without H2H matchups", () => {
    const rawPointsLeague = {
      id: 555111,
      seasonId: 2027,
      settings: {
        name: "Season Points League",
        scoringSettings: {
          scoringType: "TOTAL_SEASON_POINTS",
          scoringItems: [
            { statId: 13, points: 2 },
            { statId: 14, points: 1 },
            { statId: 32, points: 0.5 },
          ],
        },
      },
      teams: [
        {
          id: 1,
          abbrev: "B",
          name: "Second Place",
          points: 412.5,
          valuesByStat: { "13": 80, "14": 120 },
          roster: { entries: [] },
        },
        {
          id: 2,
          abbrev: "A",
          name: "First Place",
          points: 450.0,
          valuesByStat: { "13": 95, "14": 135 },
          roster: {
            entries: [
              {
                lineupSlotId: 0,
                playerPoolEntry: {
                  appliedStatTotal: 88.5,
                  player: {
                    id: 1,
                    fullName: "Connor McDavid",
                    proTeamId: 6,
                    defaultPositionId: 1,
                  },
                },
              },
            ],
          },
        },
      ],
    };

    const parsed = parseEspnFantasyLeague(rawPointsLeague, "555111", 2027)!;
    expect(parsed.isH2H).toBe(false);
    expect(parsed.leagueFormat).toBe("TOTAL_POINTS");
    expect(parsed.currentMatchups).toHaveLength(0);
    expect(parsed.teams[0].name).toBe("First Place");
    expect(parsed.teams[0].rank).toBe(1);
    expect(parsed.teams[0].pointsBack).toBe(0);
    expect(parsed.teams[0].roster[0].fantasyPoints).toBe(88.5);
    expect(parsed.teams[1].name).toBe("Second Place");
    expect(parsed.teams[1].rank).toBe(2);
    expect(parsed.teams[1].pointsBack).toBe(37.5);
    expect(parsed.teams[0].pointsByStat["13"]).toBe(190); // 95 G * 2 pts
    expect(parsed.scoringWeights["13"]).toBe(2);
  });

  it("calculates live skater and goalie fantasy points from league weights", () => {
    const customWeights = {
      ...DEFAULT_FANTASY_WEIGHTS,
      "28": 3, // HAT
      "33": 0.5, // DEF bonus per point
    };

    const dmanPts = calculateSkaterFantasyPoints(
      {
        goals: 1,
        assists: 2,
        points: 3,
        plusMinus: 2,
        ppp: 1,
        ppg: 1,
        shg: 0,
        sha: 0,
        gwg: 0,
        sog: 5,
        hits: 2,
        blockedShots: 4,
        pim: 0,
      },
      "D",
      customWeights
    );
    // 1*2 + 2*1 + 1*0.5 + 5*0.1 + 2*0.1 + 4*0.5 + 3*0.5(DEF) = 8.7
    expect(dmanPts).toBe(8.7);

    const goaliePts = calculateGoalieFantasyPoints(
      { saves: 30, shotsAgainst: 30, goalsAgainst: 0, decision: "W" },
      customWeights
    );
    // W(4) + SO(3) + 30*0.2(6) = 13.0
    expect(goaliePts).toBe(13);
  });

  it("sorts scoring categories into ESPN UI order and prefers season appliedTotal over daily appliedStatTotal", () => {
    const raw = {
      id: 777,
      seasonId: 2027,
      settings: {
        name: "Order & Season FPTS Test",
        scoringSettings: {
          scoringType: "TOTAL_SEASON_POINTS",
          scoringItems: [
            { statId: 9, points: 1 }, // OTL
            { statId: 33, points: 0.5 }, // DEF
            { statId: 14, points: 1.8 }, // A
            { statId: 6, points: 0.2 }, // SV
            { statId: 13, points: 3 }, // G
            { statId: 38, points: 0.5 }, // PPP
            { statId: 1, points: 4 }, // W
            { statId: 29, points: 0.5 }, // SOG
          ],
        },
      },
      teams: [
        {
          id: 1,
          abbrev: "T1",
          name: "Team 1",
          points: 500,
          roster: {
            entries: [
              {
                lineupSlotId: 0,
                playerPoolEntry: {
                  appliedStatTotal: 0, // daily score = 0!
                  player: {
                    id: 10,
                    fullName: "Nico Hischier",
                    proTeamId: 11,
                    defaultPositionId: 1,
                    stats: [
                      {
                        seasonId: 2027,
                        statSourceId: 0,
                        statSplitTypeId: 0,
                        appliedTotal: 148.5,
                        stats: { "13": 15, "14": 25 },
                      },
                    ],
                  },
                },
              },
            ],
          },
        },
      ],
    };

    const parsed = parseEspnFantasyLeague(raw, "777", 2027)!;
    expect(parsed.scoringCategories.map((c) => c.abbrev)).toEqual([
      "G",
      "A",
      "PPP",
      "SOG",
      "DEF",
      "W",
      "SV",
      "OTL",
    ]);
    // Must use full-season appliedTotal (148.5), NOT daily appliedStatTotal (0)
    expect(parsed.teams[0].roster[0].statSplits.season.fantasyPoints).toBe(
      148.5
    );
  });
});
