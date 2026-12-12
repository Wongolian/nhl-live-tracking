"use client";

import { createLocalStorageStore } from "@/lib/local-storage-store";

export type UnitSystem = "imperial" | "metric";

const IMPERIAL_REGIONS = new Set(["US", "LR", "MM"]);

/** Infers metric vs. imperial defaults from browser locale region; defaults to imperial on SSR. */
function detectDefaultUnitSystem(): UnitSystem {
  try {
    const locale =
      Intl.DateTimeFormat().resolvedOptions().locale ||
      navigator.language ||
      "en-US";
    const region = locale.split(/[-_]/)[1]?.toUpperCase();
    if (region) {
      return IMPERIAL_REGIONS.has(region) ? "imperial" : "metric";
    }
  } catch {
    // Fall back to imperial
  }
  return "imperial";
}

const unitStore = createLocalStorageStore<UnitSystem>({
  storageKey: "nhl-unit-system",
  changeEvent: "nhl-unit-system-change",
  serverSnapshot: "imperial",
  parse: (raw) => {
    if (raw === "imperial" || raw === "metric") return raw;
    return detectDefaultUnitSystem();
  },
  serialize: (val) => val,
});

/** Persists preferred EDGE unit system (`imperial` / `metric`) and notifies mounted hooks. */
export function setStoredUnitSystem(unit: UnitSystem): void {
  unitStore.set(unit);
}

/** Reactive client store for preferred NHL EDGE unit system (`"imperial"` on SSR). */
export function useUnitSystem(): UnitSystem {
  return unitStore.useStore();
}
