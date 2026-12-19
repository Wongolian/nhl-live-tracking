"use client";

import { useEffect, useRef } from "react";
import { useWatchlist } from "@/lib/watchlist";
import {
  applyWidgetSyncPayload,
  fetchWidgetSync,
  hasCloudSyncData,
  useWidgetSyncKey,
} from "@/lib/widget-sync";

/**
 * Automatically hydrates an empty device on boot when a Widget Sync Key is
 * configured and the cloud already holds roster, scoring, or favorite data.
 */
export function CloudSyncHydrator() {
  const syncKey = useWidgetSyncKey();
  const watchlist = useWatchlist();
  const hydratedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!syncKey || watchlist.length > 0) {
      // A deliberate local removal must not immediately restore the old roster.
      hydratedKeyRef.current = syncKey;
      return;
    }
    if (hydratedKeyRef.current === syncKey) {
      return;
    }

    let cancelled = false;
    let timer: number | undefined;
    async function hydrate(key: string, attempts = 0) {
      const cloud = await fetchWidgetSync(key);
      if (cancelled) return;
      if (!cloud) {
        if (attempts < 2) timer = window.setTimeout(() => void hydrate(key, attempts + 1), 5000);
        return;
      }
      if (hasCloudSyncData(cloud)) applyWidgetSyncPayload(cloud);
      hydratedKeyRef.current = key;
    }
    void hydrate(syncKey);

    return () => {
      window.clearTimeout(timer);
      cancelled = true;
    };
  }, [syncKey, watchlist.length]);

  return null;
}
