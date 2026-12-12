"use client";

import { createLocalStorageStore } from "@/lib/local-storage-store";

export interface GoalAlertsConfig {
  enabled: boolean;
  teamFilter: string | null; // null = all live games, or 3-letter abbrev (e.g. "EDM")
  browserNotify: boolean;
}

export const TEST_GOAL_ALERT_EVENT = "nhl-goal-alerts-test";

const DEFAULT_CONFIG: GoalAlertsConfig = {
  enabled: false,
  teamFilter: null,
  browserNotify: false,
};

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

const goalAlertsStore = createLocalStorageStore<GoalAlertsConfig>({
  storageKey: "nhl-goal-alerts-v1",
  changeEvent: "nhl-goal-alerts-change",
  serverSnapshot: DEFAULT_CONFIG,
  parse: parseConfig,
});

export function updateGoalAlertsConfig(
  patch: Partial<GoalAlertsConfig>
): GoalAlertsConfig {
  const current = goalAlertsStore.getSnapshot();
  const next: GoalAlertsConfig = {
    enabled: patch.enabled ?? current.enabled,
    teamFilter:
      patch.teamFilter !== undefined ? patch.teamFilter : current.teamFilter,
    browserNotify: patch.browserNotify ?? current.browserNotify,
  };
  goalAlertsStore.set(next);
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
  return goalAlertsStore.useStore();
}
