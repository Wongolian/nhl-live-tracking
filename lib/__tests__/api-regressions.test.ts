import { afterEach, expect, it, vi } from "vitest";
import { GET as getGame } from "@/app/api/game/[gameId]/route";
import { NextRequest } from "next/server";
import { fetchNhlGameDetails } from "../nhl/game";
import { fetchNhlShiftCharts } from "../nhl/shifts";
import { fetchTeamLeagueAnalytics } from "../nhl/team-analytics";
import { mergeRoster } from "../watchlist";
import { jsonFetcher, retrySeconds } from "../fetcher";
import { isCalendarDate, MONTH_REGEX } from "../cacheKeys";
import { POST as resolveRoster } from "@/app/api/fantasy/espn/resolve-roster/route";
import { GET as archive } from "@/app/api/teams/[abbrev]/archive/route";
import { GET as getPair } from "@/app/api/widget/sync/route";

vi.mock("next/cache", () => ({ cacheLife: vi.fn() }));
afterEach(() => {
  vi.unstubAllGlobals();
});
const gameId = "2026020547";
const box = {
  id: Number(gameId),
  homeTeam: { abbrev: "PHI" },
  awayTeam: { abbrev: "NYR" },
};

it("requests all team reports with a bounded regular season and ranks lower goals against first", async () => {
  const fetchReport = vi.fn(async (url: string) => {
    const params = new URL(url).searchParams;
    if (params.get("cayenneExp") !== "gameTypeId=2 and seasonId<=20262027 and seasonId>=20262027")
      return new Response(null, { status: 400 });
    return Response.json({ data: [
      { teamId: 22, goalsAgainstPerGame: 2 },
      { teamId: 23, goalsAgainstPerGame: 3 },
    ] });
  });
  vi.stubGlobal("fetch", fetchReport);
  const analytics = await fetchTeamLeagueAnalytics(22, 20262027);
  expect(analytics?.goalsAgainstPerGame?.rank).toBe(1);
  expect(fetchReport.mock.calls.map(([url]) => new URL(url).pathname.split("/").pop()).sort())
    .toEqual(["penalties", "percentages", "realtime", "summary"]);
});

it("uses the surviving game source after a timeout and malformed rail", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(Response.json(box))
      .mockRejectedValueOnce(new Error("timeout"))
      .mockResolvedValueOnce(new Response("<html>")),
  );
  expect(await fetchNhlGameDetails(gameId)).toEqual({
    boxscore: box,
    landing: null,
    rightRail: null,
  });
});

it("passes the longest game feed cooldown through to the browser", async () => {
  vi.useFakeTimers();
  try {
    vi.stubGlobal(
      "fetch",
      async (url: string) =>
        new Response(null, {
          status: 429,
          headers: { "Retry-After": url.endsWith("boxscore") ? "90" : "30" },
        }),
    );
    const res = await getGame(
      new NextRequest("http://localhost/api/game/" + gameId),
      { params: Promise.resolve({ gameId }) },
    );
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("90");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  } finally {
    vi.useRealTimers();
  }
});

it("only reports a missing game on two authoritative misses", async () => {
  vi.stubGlobal("fetch", async () => new Response(null, { status: 404 }));
  expect(await fetchNhlGameDetails(gameId)).toBeNull();
  vi.stubGlobal(
    "fetch",
    async (url: string) =>
      new Response(null, { status: url.endsWith("boxscore") ? 404 : 500 }),
  );
  await expect(fetchNhlGameDetails(gameId)).rejects.toMatchObject({
    status: 502,
  });
});

it("distinguishes unavailable shifts from an empty report", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ data: [] })),
  );
  await expect(fetchNhlShiftCharts(gameId)).rejects.toThrow();
  expect(await fetchNhlShiftCharts(gameId)).toEqual({ data: [], total: 0 });
});

it("keeps valid season statistics but never caches a failed roster as complete", async () => {
  vi.stubGlobal("fetch", async (url: string) =>
    url.includes("/roster/")
      ? new Response(null, { status: 503 })
      : Response.json({ skaters: [] }),
  );
  const res = await archive(
    new NextRequest("http://localhost/api/teams/EDM/archive?season=20242025"),
    { params: Promise.resolve({ abbrev: "EDM" }) },
  );
  expect(await res.json()).toMatchObject({
    roster: null,
    clubStats: { skaters: [] },
    partial: true,
  });
  expect(res.headers.get("Cache-Control")).toBe("no-store");
});

function roster(players: unknown[]) {
  return resolveRoster(
    new NextRequest("http://localhost/api/fantasy/espn/resolve-roster", {
      method: "POST",
      body: JSON.stringify({ players }),
    }),
  );
}
it("rejects malformed players and refuses ambiguous and team-only matches", async () => {
  expect((await roster([{}])).status).toBe(400);
  const hits = [
    { name: "Alex Smith", teamAbbrev: "TOR", playerId: 1111111 },
    { name: "Alex Smith", teamAbbrev: "EDM", playerId: 2222222 },
  ];
  vi.stubGlobal("fetch", async () => Response.json(hits));
  const res = await roster([
    { fullName: "Alex Smith" },
    { fullName: "Sam Smith", nhlTeamAbbrev: "TOR" },
    { fullName: "Alex Smith", nhlTeamAbbrev: "EDM" },
  ]);
  expect(await res.json()).toMatchObject({
    resolved: [{ id: "2222222" }],
    unresolved: ["Alex Smith", "Sam Smith"],
  });
});

it("updates existing players without evicting another when full", () => {
  const current = Array.from({ length: 24 }, (_, i) => ({
    name: "Player " + i,
    id: String(8470000 + i),
    teamAbbrev: "EDM",
    position: "C",
  }));
  const result = mergeRoster(current, [
    { ...current[0], id: "8888888", name: "New" },
    { ...current[1], position: "LW" },
  ]);
  expect(result.skipped).toEqual(["New"]);
  expect(result.players.map((p) => p.id)).toEqual(current.map((p) => p.id));
  expect(result.players[1].position).toBe("LW");
  expect(current[1].position).toBe("C");
});

it("validates leap days and calendar month boundaries", () => {
  expect(isCalendarDate("2024-02-29")).toBe(true);
  expect(isCalendarDate("2026-02-29")).toBe(false);
  expect(MONTH_REGEX.test("2026-13")).toBe(false);
});
it("preserves rate-limit metadata for the shared retry policy", async () => {
  vi.stubGlobal(
    "fetch",
    async () =>
      new Response(null, { status: 429, headers: { "Retry-After": "42" } }),
  );
  await expect(jsonFetcher("/api/test")).rejects.toMatchObject({
    status: 429,
    retryAfter: 42,
  });
  expect(retrySeconds("bad")).toBe(0);
});
it("requires an explicit key for widget reads", async () => {
  expect(
    (await getPair(new Request("http://localhost/api/widget/sync"))).status,
  ).toBe(400);
});
