import { afterEach, expect, it, vi } from "vitest";
import { fetchPlayerAdvancedStats } from "./player-advanced";
import { fetchSeasonReports } from "./player-reports";
import { fetchNhlPlayerHeader, fetchNhlPlayerSeasons } from "./player";

vi.mock("next/cache", () => ({ cacheLife: vi.fn() }));
vi.mock("./player", () => ({
  fetchNhlPlayerHeader: vi.fn(async () => null),
  fetchNhlPlayerSeasons: vi.fn(),
}));
vi.mock("@/lib/schedule-strength", () => ({
  getCurrentNhlSeasonId: () => 20262027,
}));

afterEach(() => vi.unstubAllGlobals());

it("uses ordered NHL season filters, finds split pages and isolates the requested player", async () => {
  vi.mocked(fetchNhlPlayerSeasons).mockResolvedValue([20262027, 20252026]);
  const requests: URL[] = [];
  vi.stubGlobal("fetch", async (url: string) => {
    const u = new URL(url);
    requests.push(u);
    const start = Number(u.searchParams.get("start"));
    const data = Array.from({ length: 100 }, (_, i) => ({
      playerId: 8478203 + start + i,
      seasonId: 20262027,
    }));
    if (start === 200) data[0] = { playerId: 8478402, seasonId: 20252026 };
    return Response.json({ total: 400, data });
  });
  const { summary, realtime } = await fetchSeasonReports(
    "skater",
    "8478402",
    2,
    ["realtime"],
  );
  expect(summary.map((row) => row.seasonId)).toEqual([20262027, 20252026]);
  expect(realtime).toEqual(summary);
  const params = requests[0].searchParams;
  expect(params.get("cayenneExp")).toBe(
    "gameTypeId=2 and seasonId<=20262027 and seasonId>=20182019",
  );
  expect(JSON.parse(params.get("sort")!)).toEqual([
    { property: "playerId", direction: "ASC" },
  ]);
  expect(params.get("limit")).toBe("100");
});

it("keeps playoff summaries for multiple ranges when optional reports fail", async () => {
  vi.mocked(fetchNhlPlayerSeasons).mockResolvedValue([
    20252026, 20162017, 20162017,
  ]);
  const request = vi.fn(async (url: string) => {
    const u = new URL(url);
    if (!u.pathname.endsWith("/summary"))
      return new Response(null, { status: 503 });
    const seasonId = u.searchParams.get("cayenneExp")?.includes("<=20262027")
      ? 20252026
      : 20162017;
    return Response.json({ total: 1, data: [{ playerId: 8476945, seasonId }] });
  });
  vi.stubGlobal("fetch", request);
  const result = await fetchSeasonReports("goalie", "8476945", 3, [
    "advanced",
    "shootout",
  ]);
  expect(result.summary).toHaveLength(2);
  expect(result.advanced).toEqual([]);
  expect(result.shootout).toEqual([]);
  expect(request).toHaveBeenCalledTimes(4);
});

it("limits comparison requests to the player's newest season", async () => {
  vi.mocked(fetchNhlPlayerSeasons).mockResolvedValue([
    20162017, 20262027, 20252026,
  ]);
  const request = vi.fn(async (url: string) => {
    expect(new URL(url).searchParams.get("cayenneExp")).toBe(
      "gameTypeId=2 and seasonId<=20262027 and seasonId>=20262027",
    );
    return Response.json({
      total: 1,
      data: [{ playerId: 8478402, seasonId: 20262027 }],
    });
  });
  vi.stubGlobal("fetch", request);
  const result = await fetchSeasonReports("skater", "8478402", 2, [], true);
  expect(result.summary).toHaveLength(1);
  expect(request).toHaveBeenCalledTimes(1);
});

it("does not label an incomplete season history as career totals", async () => {
  vi.mocked(fetchNhlPlayerSeasons).mockResolvedValue([20262027, 20252026]);
  const request = vi.fn(async () =>
    Response.json({
      total: 1,
      data: [{ playerId: 8478402, seasonId: 20262027 }],
    }),
  );
  vi.stubGlobal("fetch", request);
  const reports = await fetchSeasonReports("skater", "8478402", 2, [
    "realtime",
  ]);
  expect(reports.summary).toEqual([]);
  expect(request).toHaveBeenCalledTimes(1);
});

it.each([
  [
    "skater",
    "standard",
    [
      "summary",
      "realtime",
      "faceoffwins",
      "goalsForAgainst",
      "timeonice",
      "shootout",
    ],
  ],
  [
    "skater",
    "analytics",
    [
      "summary",
      "realtime",
      "summaryshooting",
      "percentages",
      "puckPossessions",
      "scoringRates",
    ],
  ],
  ["goalie", "standard", ["summary", "advanced"]],
  ["goalie", "analytics", ["summary", "savesByStrength", "shootout"]],
  [
    "skater",
    "compare",
    ["summary", "realtime", "percentages", "puckPossessions", "scoringRates"],
  ],
  ["goalie", "compare", ["summary", "advanced", "savesByStrength"]],
] as const)(
  "requests only the %s reports for %s and checks IDs",
  async (role, section, expected) => {
    vi.mocked(fetchNhlPlayerHeader).mockResolvedValueOnce({
      playerId: 8478402,
      firstName: { default: "Test" },
      lastName: { default: "O’Neil" },
    });
    vi.mocked(fetchNhlPlayerSeasons).mockResolvedValue([20152016, 20262027]);
    const requests: URL[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      const u = new URL(url);
      requests.push(u);
      const seasons = section === "compare" ? [20262027] : [20152016, 20262027];
      const data = seasons.flatMap((seasonId) => [
        { playerId: 8478402, seasonId, gamesPlayed: 37 },
        { playerId: 8478403, seasonId, gamesPlayed: 2 },
      ]);
      return Response.json({ total: data.length, data });
    });
    const result = await fetchPlayerAdvancedStats(
      "8478402",
      role === "goalie",
      2,
      section,
    );
    const rows =
      role === "goalie" ? result.goalieSeasons : result.skaterSeasons;
    expect(rows).toHaveLength(section === "compare" ? 1 : 2);
    expect(rows.every((row) => row.gamesPlayed === 37)).toBe(true);
    expect(requests.map((u) => u.pathname.split("/").pop()).sort()).toEqual(
      [...expected].sort(),
    );
    const range =
      "seasonId<=20262027 and seasonId>=" +
      (section === "compare" ? 20262027 : 20152016);
    for (const u of requests) {
      expect(u.searchParams.get("cayenneExp")).toBe(
        role === "goalie"
          ? 'gameTypeId=2 and goalieFullName likeIgnoreCase "%Test O’Neil%" and ' +
              range
          : "gameTypeId=2 and " +
              range +
              ' and skaterFullName likeIgnoreCase "%Test O’Neil%"',
      );
    }
  },
);

it("uses league pagination when names differ across feeds", async () => {
  vi.mocked(fetchNhlPlayerHeader).mockResolvedValueOnce({
    playerId: 8478402,
    firstName: { default: "Connor" },
    lastName: { default: "McDavid" },
  });
  vi.mocked(fetchNhlPlayerSeasons).mockResolvedValue([20262027]);
  const request = vi.fn(async (url: string) =>
    Response.json({
      total: 1,
      data: [
        {
          playerId: url.includes("likeIgnoreCase") ? 8478403 : 8478402,
          seasonId: 20262027,
        },
      ],
    }),
  );
  vi.stubGlobal("fetch", request);
  const result = await fetchSeasonReports("skater", "8478402", 2, []);
  expect(result.summary[0].playerId).toBe(8478402);
  expect(request).toHaveBeenCalledTimes(2);
});

it("does not retry a failed server response with a league-wide search", async () => {
  vi.mocked(fetchNhlPlayerHeader).mockResolvedValueOnce({
    playerId: 8478402,
    firstName: { default: "Connor" },
    lastName: { default: "McDavid" },
  });
  vi.mocked(fetchNhlPlayerSeasons).mockResolvedValue([20262027]);
  const request = vi.fn(async () => new Response(null, { status: 503 }));
  vi.stubGlobal("fetch", request);
  expect(
    (await fetchSeasonReports("skater", "8478402", 2, [])).summary,
  ).toEqual([]);
  expect(request).toHaveBeenCalledTimes(1);
});

it("retains a verified summary if an optional report rejects name filtering and recovery fails", async () => {
  vi.mocked(fetchNhlPlayerHeader).mockResolvedValueOnce({
    playerId: 8478402,
    firstName: { default: "Connor" },
    lastName: { default: "McDavid" },
  });
  vi.mocked(fetchNhlPlayerSeasons).mockResolvedValue([20262027]);
  const row = { playerId: 8478402, seasonId: 20262027 };
  vi.stubGlobal("fetch", async (url: string) =>
    url.includes("likeIgnoreCase")
      ? url.includes("/summary?")
        ? Response.json({ total: 1, data: [row] })
        : new Response(null, { status: 400 })
      : new Response(null, { status: 503 }),
  );
  const missing = new Set<string>();
  const data = await fetchSeasonReports(
    "skater",
    "8478402",
    2,
    ["realtime"],
    false,
    missing,
  );
  expect(data.summary).toEqual([row]);
  expect(missing.has("realtime")).toBe(true);
});

it("pauses cold report requests after a rate limit", async () => {
  vi.mocked(fetchNhlPlayerSeasons).mockResolvedValue([20262027]);
  const request = vi.fn(
    async () =>
      new Response(null, { status: 429, headers: { "Retry-After": "30" } }),
  );
  vi.stubGlobal("fetch", request);
  await fetchSeasonReports("skater", "8478402", 2, []);
  await fetchSeasonReports("skater", "8478550", 2, []);
  expect(request).toHaveBeenCalledTimes(1);
});
