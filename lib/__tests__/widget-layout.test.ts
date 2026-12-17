import { expect, it } from "vitest";
import { pageSize, pageWindow } from "../widget-layout";

it("fits a wide display and keeps every game reachable", () => {
  expect(pageSize(1904, 406, false)).toEqual({
    columns: 4,
    rows: 2,
    capacity: 8,
  });
  expect(pageSize(1904, 406, true).capacity).toBe(18);
  expect(pageSize(290, 200, false).capacity).toBe(1);
  expect(pageWindow(11, 8, 1)).toEqual({
    page: 1,
    pages: 2,
    start: 8,
    end: 16,
  });
  expect(pageWindow(1, 8, 4).page).toBe(0);
});
