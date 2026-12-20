import { afterEach, beforeEach, expect, it, vi } from "vitest";
let fetchPlayerFeed: typeof import("./player-feed").fetchPlayerFeed;
let playerFeedRetrySeconds: typeof import("./player-feed").playerFeedRetrySeconds;
let fetchNhlGoalieLeaders: typeof import("./leaders").fetchNhlGoalieLeaders;
let fetchNhlSkaterLeaders: typeof import("./leaders").fetchNhlSkaterLeaders;
let fetchNhlPlayerLanding: typeof import("./player").fetchNhlPlayerLanding;

// Reset process-local cooldowns and last-good snapshots between simulated clocks.
beforeEach(async () => {
  vi.resetModules();
  ({ fetchPlayerFeed, playerFeedRetrySeconds } = await import("./player-feed"));
  ({ fetchNhlGoalieLeaders, fetchNhlSkaterLeaders } =
    await import("./leaders"));
  ({ fetchNhlPlayerLanding } = await import("./player"));
});

vi.mock("next/cache", () => ({ cacheLife: vi.fn() }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("keeps the successful leaderboard available during a separate feed outage", async () => {
  const goalieData = { wins: [{ id: 8476945, value: 16 }] };
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(Response.json(goalieData))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockRejectedValueOnce(new Error("timeout")),
  );
  expect(await fetchNhlGoalieLeaders()).toEqual(goalieData);
  await expect(fetchNhlSkaterLeaders()).rejects.toMatchObject({ status: 503 });
  expect(await fetchNhlGoalieLeaders()).toEqual(goalieData);
});

it("expires old responses and never masks a real 404", async () => {
  vi.useFakeTimers();
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({ id: 1 }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ id: 1 }))
      .mockResolvedValueOnce(new Response(null, { status: 404 })),
  );
  await fetchPlayerFeed("player/1");
  vi.advanceTimersByTime(3600001);
  await expect(fetchPlayerFeed("player/1")).rejects.toMatchObject({
    status: 503,
  });
  await fetchPlayerFeed("player/1");
  expect(await fetchPlayerFeed("player/1")).toBeNull();
});

it("keeps independent leaderboard requests available during a player cooldown", async () => {
  vi.useFakeTimers();
  const request = vi
    .fn()
    .mockResolvedValueOnce(
      new Response(null, { status: 429, headers: { "Retry-After": "20" } }),
    )
    .mockResolvedValueOnce(Response.json({ points: [] }));
  vi.stubGlobal("fetch", request);
  await expect(fetchPlayerFeed("player/cold")).rejects.toMatchObject({
    status: 429,
  });
  expect(await fetchNhlSkaterLeaders(10)).toEqual({ points: [] });
  expect(request).toHaveBeenCalledTimes(2);
  vi.advanceTimersByTime(21000);
});

it("retains the correct comparison player and honors Retry-After without v1 retry traffic", async () => {
  vi.useFakeTimers();
  const request = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ playerId: 8477492, firstName: { default: "Nathan" } }),
    )
    .mockResolvedValueOnce(
      Response.json({
        statline: { regularSeason: { current: { points: { value: 30 } } } },
      }),
    )
    .mockResolvedValueOnce(Response.json({ vitals: { birthCountry: "CAN" } }))
    .mockResolvedValueOnce(
      new Response(null, { status: 429, headers: { "Retry-After": "42" } }),
    );
  vi.stubGlobal("fetch", request);
  const player = await fetchNhlPlayerLanding("8477492", "compare");
  await expect(fetchPlayerFeed("cold")).rejects.toMatchObject({ status: 429 });
  expect(playerFeedRetrySeconds()).toBe(42);
  expect(await fetchNhlPlayerLanding("8477492", "compare")).toEqual(player);
  await expect(
    fetchNhlPlayerLanding("8476453", "compare"),
  ).rejects.toMatchObject({ status: 429 });
  expect(request).toHaveBeenCalledTimes(4);
  vi.advanceTimersByTime(42000);
  expect(playerFeedRetrySeconds()).toBe(0);
});
