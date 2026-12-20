import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildSettingsBackup,
  importSettingsBackup,
} from "@/lib/settings-backup";
import {
  getWidgetSyncUrl,
  setStoredWidgetSyncKey,
  hasCloudSyncData,
  sanitizeSyncKey,
} from "@/lib/widget-sync";

function createMockWindow() {
  const storage = new Map<string, string>();
  const fetchMock = vi
    .fn()
    .mockResolvedValue({ ok: true, json: async () => ({}) });
  const dispatchEvent = vi.fn();

  const mockWin = {
    localStorage: {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => {
        storage.set(k, v);
      },
      removeItem: (k: string) => {
        storage.delete(k);
      },
    },
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent,
    fetch: fetchMock,
  };

  return { storage, fetchMock, mockWin };
}

describe("widget-sync helpers", () => {
  it("sanitizes valid sync keys and rejects invalid or too-short keys", () => {
    expect(sanitizeSyncKey("  steven-edge_2026  ")).toBe("steven-edge_2026");
    expect(sanitizeSyncKey("ab")).toBe("ab");
    expect(sanitizeSyncKey("a")).toBeNull();
    expect(sanitizeSyncKey("")).toBeNull();
    expect(sanitizeSyncKey("   ")).toBeNull();
    expect(sanitizeSyncKey("bad key!")).toBeNull();
    expect(sanitizeSyncKey("a".repeat(41))).toBeNull();
    expect(sanitizeSyncKey(null)).toBeNull();
  });

  it("builds scoped widget sync URLs when overrideKey is provided", () => {
    expect(getWidgetSyncUrl("my-edge")).toBe("/api/widget/sync?key=my-edge");
    expect(getWidgetSyncUrl("  ")).toBe("/api/widget/sync");
    expect(getWidgetSyncUrl(null)).toBe("/api/widget/sync");
  });

  it("detects populated vs empty cloud sync payloads", () => {
    expect(
      hasCloudSyncData({
        watchlist: [],
        categories: null,
        scoringProfile: null,
        favoriteTeam: null,
        updatedAt: null,
      }),
    ).toBe(false);
    expect(
      hasCloudSyncData({
        watchlist: [],
        categories: null,
        scoringProfile: null,
        favoriteTeam: "COL",
        updatedAt: "2026-12-15T00:00:00.000Z",
      }),
    ).toBe(true);
    expect(
      hasCloudSyncData({
        watchlist: [
          {
            id: "8477492",
            name: "Nathan MacKinnon",
            teamAbbrev: "COL",
            position: "C",
          },
        ],
        categories: null,
        scoringProfile: null,
        favoriteTeam: null,
        updatedAt: null,
      }),
    ).toBe(true);
  });
});

describe("settings-backup helpers", () => {
  let storage: Map<string, string>;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    const setup = createMockWindow();
    storage = setup.storage;
    fetchMock = setup.fetchMock;
    vi.stubGlobal("window", setup.mockWin);
    vi.stubGlobal("fetch", setup.fetchMock);
    vi.stubGlobal(
      "Event",
      class {
        type: string;
        constructor(type: string) {
          this.type = type;
        }
      },
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("rejects malformed JSON on import", () => {
    const res = importSettingsBackup("{bad json");
    expect(res.ok).toBe(false);
  });

  it("keeps restored settings local without a pairing key", () => {
    setStoredWidgetSyncKey(null);
    expect(
      importSettingsBackup(JSON.stringify({ favoriteTeam: "NYR" })).ok,
    ).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("restores valid backup fields, filters invalid players, and publishes sync", () => {
    setStoredWidgetSyncKey("test-device");
    const backup = JSON.stringify({
      version: 1,
      favoriteTeam: "col",
      watchlist: [
        {
          id: "8477492",
          name: "Nathan MacKinnon",
          teamAbbrev: "COL",
          position: "C",
          lineupSlot: "C",
          slotGroup: "active",
        },
        { invalid: true },
      ],
      watchlistCategories: ["goals", "assists", "ppp"],
      scoringProfile: {
        leagueName: "Test League",
        weights: { g: 2, a: 1 },
        rank: 2,
        teamCount: 10,
      },
      goalAlerts: {
        enabled: true,
        teamFilter: "COL",
        otAlerts: true,
        closeGameAlerts: true,
        powerPlayAlerts: false,
      },
    });

    const res = importSettingsBackup(backup);
    expect(res.ok).toBe(true);
    expect(storage.get("nhl-favorite-team")).toBe("COL");

    const built = buildSettingsBackup();
    expect(built.favoriteTeam).toBe("COL");
    expect(built.watchlist).toHaveLength(1);
    expect(built.watchlist[0]?.name).toBe("Nathan MacKinnon");
    expect(built.watchlistCategories).toEqual(["goals", "assists", "ppp"]);
    expect(built.scoringProfile?.leagueName).toBe("Test League");
    expect(built.goalAlerts.enabled).toBe(true);
    expect(built.goalAlerts.closeGameAlerts).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/widget/sync?key=test-device",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("normalizes invalid favoriteTeam strings to null on import", () => {
    const res = importSettingsBackup(
      JSON.stringify({ favoriteTeam: "NOT_A_TEAM_CODE" }),
    );
    expect(res.ok).toBe(true);
    expect(storage.get("nhl-favorite-team")).toBeUndefined();
  });
});
