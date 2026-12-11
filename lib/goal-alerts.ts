"use client";

import { useSyncExternalStore } from "react";

export interface GoalAlertsConfig {
  enabled: boolean;
  teamFilter: string | null; // null = all live games, or 3-letter abbrev (e.g. "EDM")
  browserNotify: boolean;
}

const STORAGE_KEY = "nhl-goal-alerts-v1";
const CHANGE_EVENT = "nhl-goal-alerts-change";
export const TEST_GOAL_ALERT_EVENT = "nhl-goal-alerts-test";

const DEFAULT_CONFIG: GoalAlertsConfig = {
  enabled: false,
  teamFilter: null,
  browserNotify: false,
};

let cachedRaw: string | null = null;
let cachedConfig: GoalAlertsConfig = DEFAULT_CONFIG;

function parseConfig(raw: string | null): GoalAlertsConfig {
  if (!raw) return DEFAULT_CONFIG;
  try {
    const parsed = JSON.parse(raw) as Partial<GoalAlertsConfig>;
    return {
      enabled: Boolean(parsed.enabled),
      teamFilter:
        typeof parsed.teamFilter === "string" && parsed.teamFilter.length === 3
          ? parsed.teamFilter.toUpperCase()
          : null,
      browserNotify: Boolean(parsed.browserNotify),
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

function getSnapshot(): GoalAlertsConfig {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) {
      return cachedConfig;
    }
    cachedRaw = raw;
    cachedConfig = parseConfig(raw);
    return cachedConfig;
  } catch {
    return DEFAULT_CONFIG;
  }
}

function getServerSnapshot(): GoalAlertsConfig {
  return DEFAULT_CONFIG;
}

function subscribe(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  window.addEventListener(CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CHANGE_EVENT, callback);
  };
}

export function updateGoalAlertsConfig(
  patch: Partial<GoalAlertsConfig>
): GoalAlertsConfig {
  const current = getSnapshot();
  const next: GoalAlertsConfig = {
    enabled: patch.enabled ?? current.enabled,
    teamFilter:
      patch.teamFilter !== undefined ? patch.teamFilter : current.teamFilter,
    browserNotify: patch.browserNotify ?? current.browserNotify,
  };

  try {
    const serialized = JSON.stringify(next);
    window.localStorage.setItem(STORAGE_KEY, serialized);
    cachedRaw = serialized;
    cachedConfig = next;
  } catch {
    cachedConfig = next;
  }

  window.dispatchEvent(new Event(CHANGE_EVENT));
  return next;
}

export function triggerTestGoalAlert(teamFilter?: string | null): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(TEST_GOAL_ALERT_EVENT, {
      detail: { teamFilter: teamFilter ?? null },
    })
  );
}

export function useGoalAlertsConfig(): GoalAlertsConfig {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
