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
    if (!syncKey || watchlist.length > 0 || hydratedKeyRef.current === syncKey) {
      return;
    }

    let cancelled = false;
    hydratedKeyRef.current = syncKey;

    void fetchWidgetSync(syncKey).then((cloud) => {
      if (cancelled || !cloud || !hasCloudSyncData(cloud)) return;
      applyWidgetSyncPayload(cloud);
    });

    return () => {
      cancelled = true;
    };
  }, [syncKey, watchlist.length]);

  return null;
}
