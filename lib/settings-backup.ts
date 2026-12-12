"use client";

import { setStoredFavoriteTeam } from "@/lib/favorites";
import {
  type GoalAlertsConfig,
  updateGoalAlertsConfig,
} from "@/lib/goal-alerts";
import { publishWidgetSync } from "@/lib/widget-sync";
import {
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
      []
    ),
    scoringProfile: readJsonStorage<LeagueScoringProfile | null>(
      "nhl-fantasy-scoring-profile-v1",
      null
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
} {
  try {
    const parsed = JSON.parse(jsonText) as Partial<SettingsBackupPayload>;
    if (!parsed || typeof parsed !== "object") {
      return { ok: false, message: "Invalid backup JSON format." };
    }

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

    if (Array.isArray(parsed.watchlist)) {
      const validPlayers = parsed.watchlist.filter(
        (p): p is WatchedPlayer =>
          Boolean(p) && typeof p.id === "string" && typeof p.name === "string"
      );
      replaceWatchlist(validPlayers);
      syncPatch.watchlist = validPlayers;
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

    if (Object.keys(syncPatch).length > 0) {
      publishWidgetSync(syncPatch);
    }

    return { ok: true, message: "Settings restored successfully." };
  } catch {
    return { ok: false, message: "Could not parse backup JSON file." };
  }
}
