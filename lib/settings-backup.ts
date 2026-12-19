"use client";

import { setStoredFavoriteTeam } from "@/lib/favorites";
import {
  type GoalAlertsConfig,
  updateGoalAlertsConfig,
} from "@/lib/goal-alerts";
import { publishWidgetSync, getStoredWidgetSyncKey } from "@/lib/widget-sync";
import {
  FANTASY_CATEGORIES,
  MAX_WATCHLIST,
  type FantasyCategoryKey,
  type LeagueScoringProfile,
  type WatchedPlayer,
  replaceWatchlist,
  setLeagueScoringProfile,
  setWatchlistCategories,
} from "@/lib/watchlist";

export interface SettingsBackupPayload {
  version: 1;
  exportedAt: string;
  favoriteTeam: string | null;
  watchlist: WatchedPlayer[];
  watchlistCategories: FantasyCategoryKey[];
  scoringProfile: LeagueScoringProfile | null;
  goalAlerts: GoalAlertsConfig;
}

function readJsonStorage<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function buildSettingsBackup(): SettingsBackupPayload {
  const fav =
    typeof window !== "undefined"
      ? window.localStorage.getItem("nhl-favorite-team") || null
      : null;
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    favoriteTeam: fav,
    watchlist: readJsonStorage<WatchedPlayer[]>("nhl-player-watchlist-v1", []),
    watchlistCategories: readJsonStorage<FantasyCategoryKey[]>(
      "nhl-watchlist-categories-v1",
      [],
    ),
    scoringProfile: readJsonStorage<LeagueScoringProfile | null>(
      "nhl-fantasy-scoring-profile-v1",
      null,
    ),
    goalAlerts: readJsonStorage<GoalAlertsConfig>("nhl-goal-alerts-v1", {
      enabled: false,
      teamFilter: null,
      browserNotify: false,
      soundEnabled: false,
      otAlerts: true,
      closeGameAlerts: false,
      powerPlayAlerts: false,
    }),
  };
}

export function downloadSettingsBackup(): void {
  if (typeof window === "undefined") return;
  const payload = buildSettingsBackup();
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `nhl-live-settings-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function importSettingsBackup(jsonText: string): {
  ok: boolean;
  message: string;
  sync?: Promise<boolean>;
} {
  try {
    const parsed = JSON.parse(jsonText) as Partial<SettingsBackupPayload>;
    if (!parsed || typeof parsed !== "object") {
      return { ok: false, message: "Invalid backup JSON format." };
    }

    const fields = [
      "favoriteTeam",
      "watchlist",
      "watchlistCategories",
      "scoringProfile",
      "goalAlerts",
    ];
    const sp = parsed.scoringProfile;
    // Older partial exports have no version. Validate all fields before writing any store.
    if (
      (parsed.version !== undefined && parsed.version !== 1) ||
      !fields.some((k) => k in parsed) ||
      ("watchlist" in parsed &&
        (!Array.isArray(parsed.watchlist) ||
          parsed.watchlist.length > MAX_WATCHLIST)) ||
      ("watchlistCategories" in parsed &&
        (!Array.isArray(parsed.watchlistCategories) ||
          parsed.watchlistCategories.some(
            (key) => !FANTASY_CATEGORIES.some((c) => c.key === key),
          ))) ||
      (sp != null &&
        (typeof sp.leagueName !== "string" ||
          !sp.weights ||
          typeof sp.weights !== "object" ||
          Array.isArray(sp.weights) ||
          Object.values(sp.weights).some((v) => !Number.isFinite(v)))) ||
      ("goalAlerts" in parsed &&
        (!parsed.goalAlerts ||
          typeof parsed.goalAlerts !== "object" ||
          Array.isArray(parsed.goalAlerts) ||
          Object.entries(parsed.goalAlerts).some(([k, v]) =>
            k === "teamFilter"
              ? v !== null && typeof v !== "string"
              : typeof v !== "boolean",
          )))
    ) {
      return {
        ok: false,
        message: "Unsupported or invalid backup. No settings changed.",
      };
    }
    const players = parsed.watchlist?.filter(
      (p) =>
        p &&
        typeof p.id === "string" &&
        /^\d{5,9}$/.test(p.id) &&
        typeof p.name === "string" &&
        p.name.trim() &&
        typeof p.teamAbbrev === "string" &&
        typeof p.position === "string",
    );
    if (parsed.watchlist?.length && !players?.length)
      return {
        ok: false,
        message: "No valid players in the backup. No settings changed.",
      };

    const syncPatch: Record<string, unknown> = {};

    if ("favoriteTeam" in parsed) {
      const fav =
        typeof parsed.favoriteTeam === "string" &&
        /^[A-Z]{2,4}$/i.test(parsed.favoriteTeam.trim())
          ? parsed.favoriteTeam.trim().toUpperCase()
          : null;
      setStoredFavoriteTeam(fav);
      syncPatch.favoriteTeam = fav;
    }

    if (players) {
      replaceWatchlist(players);
      syncPatch.watchlist = players;
      if (!players.length) syncPatch.forceClear = true;
    }

    if (
      Array.isArray(parsed.watchlistCategories) &&
      parsed.watchlistCategories.length > 0
    ) {
      setWatchlistCategories(parsed.watchlistCategories);
      syncPatch.categories = parsed.watchlistCategories;
    }

    if ("scoringProfile" in parsed) {
      const sp = parsed.scoringProfile;
      if (
        sp &&
        typeof sp === "object" &&
        typeof sp.leagueName === "string" &&
        sp.weights &&
        typeof sp.weights === "object"
      ) {
        setLeagueScoringProfile(sp);
        syncPatch.scoringProfile = sp;
      } else if (sp === null) {
        setLeagueScoringProfile(null);
        syncPatch.scoringProfile = null;
      }
    }

    if (parsed.goalAlerts && typeof parsed.goalAlerts === "object") {
      updateGoalAlertsConfig(parsed.goalAlerts);
    }

    const sync =
      Object.keys(syncPatch).length && getStoredWidgetSyncKey()
        ? publishWidgetSync(syncPatch)
        : undefined;
    return { ok: true, message: "Settings restored locally.", sync };
  } catch {
    return { ok: false, message: "Could not parse backup JSON file." };
  }
}
