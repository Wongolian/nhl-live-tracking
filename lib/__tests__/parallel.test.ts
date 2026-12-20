import { it, expect } from "vitest";
import { mapLimited } from "../parallel";
it("keeps the roster in order and caps simultaneous requests", async () => {
  let pending = 0,
    peak = 0;
  const result = await mapLimited([4, 1, 3, 2], 2, async (value) => {
    peak = Math.max(peak, ++pending);
    await new Promise((resolve) => setTimeout(resolve, value));
    pending--;
    return value * 2;
  });
  expect(peak).toBe(2);
  expect(result).toEqual([8, 2, 6, 4]);
  expect(await mapLimited([], 2, async () => 1)).toEqual([]);
});
