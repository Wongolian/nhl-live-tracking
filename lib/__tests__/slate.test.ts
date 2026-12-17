import { expect, it } from "vitest";
import { orderGames } from "../slate";

it("orders favorite, live, scheduled and finished games without changing the feed", () => {
  const games = ["OFF", "PRE", "FUT", "CRIT", "FINAL"].map((gameState, id) => ({
    id,
    gameState,
    homeTeam: { abbrev: id === 4 ? "NYR" : "BOS" },
    awayTeam: { abbrev: "TOR" },
    startTimeUTC: id === 2 ? "2026-12-16T18:00:00Z" : "2026-12-16T22:00:00Z",
  }));
  expect(orderGames(games, "NYR").map((g) => g.id)).toEqual([4, 3, 2, 1, 0]);
  expect(orderGames(games, null).map((g) => g.id)).toEqual([3, 2, 1, 0, 4]);
  expect(games.map((g) => g.id)).toEqual([0, 1, 2, 3, 4]);
});
