"use client";

import { useSyncExternalStore } from "react";

export type UnitSystem = "imperial" | "metric";

const UNIT_STORAGE_KEY = "nhl-unit-system";
const UNIT_CHANGE_EVENT = "nhl-unit-system-change";

const IMPERIAL_REGIONS = new Set(["US", "LR", "MM"]);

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

function getUnitSnapshot(): UnitSystem {
  try {
    const stored = window.localStorage.getItem(UNIT_STORAGE_KEY);
    if (stored === "imperial" || stored === "metric") {
      return stored;
    }
  } catch {
    // Ignore storage errors
  }
  return detectDefaultUnitSystem();
}

function getUnitServerSnapshot(): UnitSystem {
  return "imperial";
}

function subscribeUnits(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  window.addEventListener(UNIT_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(UNIT_CHANGE_EVENT, callback);
  };
}

export function setStoredUnitSystem(unit: UnitSystem): void {
  try {
    window.localStorage.setItem(UNIT_STORAGE_KEY, unit);
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new Event(UNIT_CHANGE_EVENT));
}

export function useUnitSystem(): UnitSystem {
  return useSyncExternalStore(
    subscribeUnits,
    getUnitSnapshot,
    getUnitServerSnapshot
  );
}
