import { afterEach, describe, expect, it, vi } from "vitest";
import { normalizeGames, normalizeProfile } from "./player-v2";
import {
  fetchNhlPlayerGameLog,
  fetchNhlPlayerLanding,
  fetchNhlPlayerHeader,
} from "./player";

vi.mock("next/cache", () => ({ cacheLife: vi.fn() }));

const header = {
  playerId: 8478402,
  team: { abbrev: "EDM" },
  heightInches: 74,
  weightPounds: 190,
  isCaptain: true,
  mostRecentSeason: 20262027,
};
const row = {
  season: 20262027,
  gameTypeId: 2,
  leagueAbbrev: { default: "NHL" },
};
const stats = {
  statline: {
    regularSeason: {
      current: {
        seasonId: row.season,
        points: { value: 78, rank: 1, rankType: "league", isTied: true },
      },
    },
  },
  seasonTotals: [
    { ...row, shots: 10, goals: 3, plusMinus: -1 },
    { ...row, shots: 30, goals: 5, plusMinus: 3 },
    { ...row, shots: 40, gameTypeId: 3 },
    { ...row, shots: 50, leagueAbbrev: { default: "AHL" } },
  ],
};

describe("NHL v2 player data", () => {
  it("merges ranked values with NHL regular-season stats across trades", () => {
    const player = normalizeProfile(header, stats);
    expect(player).toMatchObject({
      currentTeamAbbrev: "EDM",
      heightInCentimeters: 188,
      weightInKilograms: 86,
      ranks: { points: "T-1 in NHL" },
      featuredStats: {
        regularSeason: {
          subSeason: {
            points: 78,
            shots: 40,
            goals: 8,
            shootingPctg: 0.2,
            plusMinus: 2,
          },
        },
      },
    });
    expect(player.seasonTotals).toHaveLength(3);
  });

  it("keeps a retired player's last season when only career rankings exist", () => {
    const player = normalizeProfile(
      {
        ...header,
        isInactiveNHL: true,
        badges: [{ title: { default: "Hockey Hall of Fame" } }],
      },
      {
        statline: { regularSeason: { career: { points: { value: 100 } } } },
        seasonTotals: [{ ...row, points: 9 }],
      },
    );
    expect(player.isActive).toBe(false);
    expect(player.inHHOF).toBe(true);
    expect(player.featuredStats?.regularSeason?.subSeason?.points).toBe(9);
  });

  it("handles both trophy years and season identifiers", () => {
    const player = normalizeProfile(header, stats, {
      awards: [
        {
          name: { default: "Hart Memorial Trophy" },
          details: [{ seasonWon: 20162017 }, { yearWon: 2021 }],
        },
      ],
    });
    expect(player.awards?.[0].years).toEqual([2017, 2021]);
    expect(player.awards?.[0].seasons).toEqual([
      { seasonId: 20162017 },
      { seasonId: undefined },
    ]);
  });

  it("keeps goalie rates, zero values and recent form", () => {
    const player = normalizeProfile(
      { ...header, position: "G" },
      {
        statline: {
          regularSeason: {
            current: { savePctg: { value: 0.921 }, shutouts: { value: 0 } },
          },
        },
        last5: { totals: { record: "4-1-0" } },
      },
    );
    expect(player.featuredStats?.regularSeason?.subSeason).toEqual({
      savePctg: 0.921,
      shutouts: 0,
    });
    expect(player.recentTotals?.record).toBe("4-1-0");
  });

  it("maps full and last-five log IDs and scores without inferring goalie decisions", () => {
    const game = {
      gameDate: "2026-12-17",
      homeTeam: { abbrev: "EDM" },
      awayTeam: { abbrev: "DAL" },
      homeScore: 2,
      awayScore: 0,
    };
    const [road, home] = normalizeGames([
      { ...game, id: 1, homeRoadFlag: "R", shotsAgainst: 22 },
      { ...game, gameId: 2, homeRoadFlag: "H" },
    ]);
    expect(road).toMatchObject({
      gameId: 1,
      opponentAbbrev: "EDM",
      teamScore: 0,
      opponentScore: 2,
      shotsAgainst: 22,
    });
    expect(road.decision).toBeUndefined();
    expect(home).toMatchObject({
      gameId: 2,
      opponentAbbrev: "DAL",
      teamScore: 2,
    });
  });
});

describe("NHL player endpoint selection", () => {
  afterEach(() => vi.unstubAllGlobals());
  function mockEndpoints(data: Record<string, unknown>) {
    const request = vi.fn(async (url: string) => {
      const path = new URL(url).pathname.split("/8478402/")[1];
      return path in data
        ? Response.json(data[path])
        : new Response(null, { status: 404 });
    });
    vi.stubGlobal("fetch", request);
    return request;
  }

  it("skips unnecessary calls on the watchlist and header-only routes", async () => {
    const request = mockEndpoints({ header, "player-stats": stats });
    await fetchNhlPlayerHeader("8478402");
    expect(request).toHaveBeenCalledTimes(1);
    await fetchNhlPlayerLanding("8478402", "watchlist");
    expect(request.mock.calls.map(([url]) => url)).toEqual(
      ["header", "header", "player-stats"].map(
        (path) => "https://api-web.nhle.com/v2/player/8478402/" + path,
      ),
    );
  });

  it("fills missing bio data from v1 without discarding v2 stats", async () => {
    mockEndpoints({
      header,
      "player-stats": stats,
      landing: { birthCountry: "CAN" },
    });
    const player = await fetchNhlPlayerLanding("8478402");
    expect(player?.birthCountry).toBe("CAN");
    expect(player?.ranks?.points).toBe("T-1 in NHL");
  });

  it("falls back to the legacy game log on a v2 service failure", async () => {
    const log = { gameLog: [{ gameId: 123 }] };
    const request = vi
      .fn()
      .mockRejectedValueOnce(new Error("timeout"))
      .mockResolvedValueOnce(Response.json(log));
    vi.stubGlobal("fetch", request);
    expect(await fetchNhlPlayerGameLog("8478402")).toEqual(log);
    expect(request.mock.calls[1][0]).toContain(
      "/v1/player/8478402/game-log/now",
    );
  });
});
