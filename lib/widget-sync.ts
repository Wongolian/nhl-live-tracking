"use client";

import { createLocalStorageStore } from "@/lib/local-storage-store";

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

export function publishWidgetSync(
  patch: Record<string, unknown>,
  overrideKey?: string | null
): void {
  if (typeof window === "undefined") return;
  void fetch(getWidgetSyncUrl(overrideKey), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  }).catch(() => {
    // Best-effort widget sync
  });
}
