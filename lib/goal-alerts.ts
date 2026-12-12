"use client";

import { createLocalStorageStore } from "@/lib/local-storage-store";

export interface GoalAlertsConfig {
  enabled: boolean;
  teamFilter: string | null; // null = all live games, or 3-letter abbrev (e.g. "EDM")
  browserNotify: boolean;
  soundEnabled: boolean;
  otAlerts: boolean;
  closeGameAlerts: boolean;
  powerPlayAlerts: boolean;
}

export const TEST_GOAL_ALERT_EVENT = "nhl-goal-alerts-test";

const DEFAULT_CONFIG: GoalAlertsConfig = {
  enabled: false,
  teamFilter: null,
  browserNotify: false,
  soundEnabled: false,
  otAlerts: true,
  closeGameAlerts: false,
  powerPlayAlerts: false,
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
      soundEnabled: Boolean(parsed.soundEnabled),
      otAlerts: parsed.otAlerts !== undefined ? Boolean(parsed.otAlerts) : true,
      closeGameAlerts: Boolean(parsed.closeGameAlerts),
      powerPlayAlerts: Boolean(parsed.powerPlayAlerts),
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
    soundEnabled: patch.soundEnabled ?? current.soundEnabled,
    otAlerts: patch.otAlerts ?? current.otAlerts,
    closeGameAlerts: patch.closeGameAlerts ?? current.closeGameAlerts,
    powerPlayAlerts: patch.powerPlayAlerts ?? current.powerPlayAlerts,
  };
  goalAlertsStore.set(next);
  return next;
}

/**
 * Plays a crisp, unobtrusive two-tone Web Audio goal chime when enabled.
 * Fails silently if AudioContext is unavailable or blocked by autoplay policy.
 */
export function playGoalChime(): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, start: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration);
    };

    playTone(587.33, now, 0.14); // D5
    playTone(880.0, now + 0.12, 0.22); // A5
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 500);
  } catch {
    // Ignore autoplay/AudioContext restrictions
  }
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
