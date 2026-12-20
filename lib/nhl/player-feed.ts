import { fetchWithTimeout, NhlApiError } from "./client";

// Only public player and leaderboard feeds. Next handles normal caching.
// Keep a bounded last-good copy for transient failures after cache expiry.
const snapshots = new Map<string, { savedAt: number; data: unknown }>();
const MAX_ENTRIES = 128;
const MAX_AGE = 60 * 60 * 1000;
// Independent feed families keep a cold leaderboard miss from disabling profiles.
const retryAt = { player: 0, leaders: 0 };

export function playerFeedRetrySeconds(group: keyof typeof retryAt = "player") {
  return Math.max(0, Math.ceil((retryAt[group] - Date.now()) / 1000));
}

export async function fetchPlayerFeed<T>(url: string): Promise<T | null> {
  const group = url.includes("-stats-leaders/") ? "leaders" : "player";
  const previous = snapshots.get(url);
  try {
    if (playerFeedRetrySeconds(group)) {
      throw new NhlApiError("NHL player data is rate limited.", 429);
    }
    const response = await fetchWithTimeout(url);
    if (response.status === 404) {
      snapshots.delete(url);
      return null;
    }
    if (response.status === 429) {
      const retry = response.headers.get("retry-after") ?? "";
      const until =
        Number(retry) > 0
          ? Date.now() + Number(retry) * 1000
          : Date.parse(retry);
      retryAt[group] = Math.max(
        retryAt[group],
        until > Date.now() ? until : Date.now() + 60_000,
      );
    }
    if (!response.ok)
      throw new NhlApiError("NHL player feed unavailable.", response.status);
    const data: T = await response.json();
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      throw new NhlApiError("Invalid NHL player feed.");
    }
    snapshots.delete(url);
    if (snapshots.size >= MAX_ENTRIES) {
      const oldest = snapshots.keys().next().value;
      if (oldest) snapshots.delete(oldest);
    }
    snapshots.set(url, { savedAt: Date.now(), data });
    return data;
  } catch (error) {
    const transient =
      !(error instanceof NhlApiError) ||
      error.status === 429 ||
      error.status >= 500;
    if (transient && previous && Date.now() - previous.savedAt < MAX_AGE) {
      return previous.data as T;
    }
    throw error;
  }
}
