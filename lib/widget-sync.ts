"use client";

import type { WidgetSyncPayload } from "@/app/api/widget/sync/route";
import { setStoredFavoriteTeam } from "@/lib/favorites";
import { createLocalStorageStore } from "@/lib/local-storage-store";
import {
  replaceWatchlist,
  setLeagueScoringProfile,
  setWatchlistCategories,
} from "@/lib/watchlist";

const SYNC_KEY_PATTERN = /^[a-zA-Z0-9_-]{2,40}$/;

export function sanitizeSyncKey(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  return SYNC_KEY_PATTERN.test(trimmed) ? trimmed : null;
}

const widgetSyncKeyStore = createLocalStorageStore<string | null>({
  storageKey: "nhl-widget-sync-key-v1",
  changeEvent: "nhl-widget-sync-key-change",
  serverSnapshot: null,
  parse: (raw) => sanitizeSyncKey(raw),
  serialize: (val) => sanitizeSyncKey(val),
});

export function getStoredWidgetSyncKey(): string | null {
  return widgetSyncKeyStore.getSnapshot();
}

export function setStoredWidgetSyncKey(key: string | null): void {
  widgetSyncKeyStore.set(sanitizeSyncKey(key));
}

export function useWidgetSyncKey(): string | null {
  return widgetSyncKeyStore.useStore();
}

export function getWidgetSyncUrl(overrideKey?: string | null): string {
  const effectiveKey =
    overrideKey !== undefined
      ? sanitizeSyncKey(overrideKey)
      : getStoredWidgetSyncKey();
  return effectiveKey
    ? `/api/widget/sync?key=${encodeURIComponent(effectiveKey)}`
    : "/api/widget/sync";
}

export function hasCloudSyncData(
  payload: WidgetSyncPayload | null | undefined,
): boolean {
  return Boolean(
    payload &&
    (payload.watchlist.length > 0 ||
      payload.favoriteTeam ||
      payload.scoringProfile),
  );
}

export async function fetchWidgetSync(
  overrideKey?: string | null,
): Promise<WidgetSyncPayload | null> {
  if (
    typeof window === "undefined" ||
    !(overrideKey === undefined
      ? getStoredWidgetSyncKey()
      : sanitizeSyncKey(overrideKey))
  )
    return null;
  try {
    const res = await fetch(getWidgetSyncUrl(overrideKey), {
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as WidgetSyncPayload;
  } catch {
    return null;
  }
}

export function applyWidgetSyncPayload(payload: WidgetSyncPayload): {
  playersApplied: number;
  favoriteTeamApplied: boolean;
} {
  if (payload.watchlist.length > 0) {
    replaceWatchlist(payload.watchlist);
  }
  if (payload.categories && payload.categories.length > 0) {
    setWatchlistCategories(payload.categories);
  }
  if (payload.scoringProfile) {
    setLeagueScoringProfile(payload.scoringProfile);
  }
  if (payload.favoriteTeam) {
    setStoredFavoriteTeam(payload.favoriteTeam);
  }
  return {
    playersApplied: payload.watchlist.length,
    favoriteTeamApplied: Boolean(payload.favoriteTeam),
  };
}

export async function publishWidgetSync(
  patch: Record<string, unknown>,
  overrideKey?: string | null,
): Promise<boolean> {
  if (
    typeof window === "undefined" ||
    !(overrideKey === undefined
      ? getStoredWidgetSyncKey()
      : sanitizeSyncKey(overrideKey))
  )
    return false;
  try {
    const res = await fetch(getWidgetSyncUrl(overrideKey), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    return res.ok;
  } catch {
    // Best-effort widget sync
    return false;
  }
}
