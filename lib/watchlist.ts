"use client";

import { createLocalStorageStore } from "@/lib/local-storage-store";

export interface WatchedPlayer {
  id: string;
  name: string;
  teamAbbrev: string;
  position: string;
  headshot?: string;
  lineupSlot?: string;
  slotGroup?: "active" | "bench" | "ir";
}

const MAX_WATCHLIST = 24;
const EMPTY_LIST: WatchedPlayer[] = [];

function parseList(raw: string | null): WatchedPlayer[] {
  if (!raw) return EMPTY_LIST;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return EMPTY_LIST;
    return parsed
      .filter(
        (item): item is WatchedPlayer =>
          Boolean(item) &&
          typeof item.id === "string" &&
          typeof item.name === "string"
      )
      .slice(0, MAX_WATCHLIST);
  } catch {
    return EMPTY_LIST;
  }
}

const watchlistStore = createLocalStorageStore<WatchedPlayer[]>({
  storageKey: "nhl-player-watchlist-v1",
  changeEvent: "nhl-player-watchlist-change",
  serverSnapshot: EMPTY_LIST,
  parse: parseList,
  serialize: (next) => JSON.stringify(next.slice(0, MAX_WATCHLIST)),
});

export function toggleWatchedPlayer(player: WatchedPlayer): boolean {
  const current = watchlistStore.getSnapshot();
  const exists = current.some((p) => p.id === player.id);
  if (exists) {
    watchlistStore.set(current.filter((p) => p.id !== player.id));
    return false;
  }
  watchlistStore.set([player, ...current].slice(0, MAX_WATCHLIST));
  return true;
}

export function mergeRoster(
  current: WatchedPlayer[],
  incoming: WatchedPlayer[],
) {
  const players = new Map(current.map((p) => [p.id, p]));
  const skipped: string[] = [];
  const added = new Set<string>();
  const updated = new Set<string>();
  for (const player of incoming) {
    const previous = players.get(player.id);
    if (!previous && players.size >= MAX_WATCHLIST) {
      skipped.push(player.name);
      continue;
    }
    if (!previous) added.add(player.id);
    else if (!added.has(player.id)) updated.add(player.id);
    players.set(player.id, { ...previous, ...player });
  }
  return {
    players: [...players.values()],
    added: added.size,
    updated: updated.size,
    skipped,
  };
}

export function importWatchedPlayers(incoming: WatchedPlayer[]) {
  const result = mergeRoster(watchlistStore.getSnapshot(), incoming);
  if (result.added || result.updated) watchlistStore.set(result.players);
  return result;
}

export function addWatchedPlayer(player: WatchedPlayer): void {
  const current = watchlistStore.getSnapshot();
  const existingIdx = current.findIndex((p) => p.id === player.id);
  if (existingIdx >= 0) {
    const next = [...current];
    next[existingIdx] = {
      ...next[existingIdx],
      ...player,
    };
    watchlistStore.set(next);
    return;
  }
  watchlistStore.set([player, ...current].slice(0, MAX_WATCHLIST));
}

export function removeWatchedPlayer(playerId: string): void {
  const current = watchlistStore.getSnapshot();
  watchlistStore.set(current.filter((p) => p.id !== playerId));
}

export function clearWatchlist(): void {
  watchlistStore.set([]);
}

export function replaceWatchlist(players: WatchedPlayer[]): void {
  watchlistStore.set(players.slice(0, MAX_WATCHLIST));
}

export function useWatchlist(): WatchedPlayer[] {
  return watchlistStore.useStore();
}

/* -------------------------------------------------------------------------- */
/* Customizable Fantasy Stat Categories                                       */
/* -------------------------------------------------------------------------- */

export type FantasyCategoryKey =
  | "goals"
  | "assists"
  | "points"
  | "plusMinus"
  | "ppp"
  | "ppg"
  | "shg"
  | "sha"
  | "gwg"
  | "sog"
  | "hits"
  | "blockedShots"
  | "pim";

export interface FantasyCategoryDef {
  key: FantasyCategoryKey;
  label: string;
  shortLabel: string;
  highlight?: boolean;
}

export const FANTASY_CATEGORIES: readonly FantasyCategoryDef[] = [
  { key: "goals", label: "Goals", shortLabel: "G" },
  { key: "assists", label: "Assists", shortLabel: "A" },
  { key: "points", label: "Points", shortLabel: "P", highlight: true },
  { key: "plusMinus", label: "Plus/Minus", shortLabel: "+/-" },
  { key: "ppp", label: "Power Play Points", shortLabel: "PPP" },
  { key: "ppg", label: "Power Play Goals", shortLabel: "PPG" },
  { key: "shg", label: "SH Goals", shortLabel: "SHG" },
  { key: "sha", label: "SH Assists", shortLabel: "SHA" },
  { key: "gwg", label: "GW Goals", shortLabel: "GWG" },
  { key: "sog", label: "Shots", shortLabel: "SOG" },
  { key: "hits", label: "Hits", shortLabel: "HIT" },
  { key: "blockedShots", label: "Blocks", shortLabel: "BLK" },
  { key: "pim", label: "Penalty Min", shortLabel: "PIM" },
];

export const DEFAULT_WATCHLIST_CATEGORIES: FantasyCategoryKey[] = [
  "goals",
  "assists",
  "points",
  "sog",
  "hits",
  "blockedShots",
];

export const FANTASY_LEAGUE_PRESET: FantasyCategoryKey[] = [
  "goals",
  "assists",
  "ppp",
  "shg",
  "sha",
  "gwg",
  "sog",
  "hits",
  "blockedShots",
];

const VALID_CAT_KEYS = new Set<FantasyCategoryKey>(
  FANTASY_CATEGORIES.map((c) => c.key)
);

function normalizeCategories(keys: FantasyCategoryKey[]): FantasyCategoryKey[] {
  const picked = new Set(keys.filter((k) => VALID_CAT_KEYS.has(k)));
  if (picked.size === 0) return DEFAULT_WATCHLIST_CATEGORIES;
  return FANTASY_CATEGORIES.map((c) => c.key).filter((k) => picked.has(k));
}

function parseCategories(raw: string | null): FantasyCategoryKey[] {
  if (!raw) return DEFAULT_WATCHLIST_CATEGORIES;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_WATCHLIST_CATEGORIES;
    return normalizeCategories(parsed as FantasyCategoryKey[]);
  } catch {
    return DEFAULT_WATCHLIST_CATEGORIES;
  }
}

const categoriesStore = createLocalStorageStore<FantasyCategoryKey[]>({
  storageKey: "nhl-watchlist-categories-v1",
  changeEvent: "nhl-watchlist-categories-change",
  serverSnapshot: DEFAULT_WATCHLIST_CATEGORIES,
  parse: parseCategories,
});

export function setWatchlistCategories(keys: FantasyCategoryKey[]): void {
  categoriesStore.set(normalizeCategories(keys));
}

export function toggleWatchlistCategory(key: FantasyCategoryKey): void {
  const current = categoriesStore.getSnapshot();
  const exists = current.includes(key);
  if (exists && current.length <= 1) {
    return;
  }
  const next = exists ? current.filter((k) => k !== key) : [...current, key];
  setWatchlistCategories(next);
}

export function useWatchlistCategories(): FantasyCategoryKey[] {
  return categoriesStore.useStore();
}

/* -------------------------------------------------------------------------- */
/* Synced ESPN League Scoring Weights (shared with Watchlist live FPTS)       */
/* -------------------------------------------------------------------------- */

export interface LeagueScoringProfile {
  leagueName: string;
  weights: Record<string, number>;
  teamName?: string;
  seasonPoints?: number;
  rank?: number;
  teamCount?: number;
}

function parseScoringProfile(raw: string | null): LeagueScoringProfile | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<LeagueScoringProfile>;
    if (
      typeof parsed.leagueName === "string" &&
      parsed.weights &&
      typeof parsed.weights === "object" &&
      Object.keys(parsed.weights).length > 0
    ) {
      return {
        leagueName: parsed.leagueName,
        weights: parsed.weights,
        ...(typeof parsed.teamName === "string" ? { teamName: parsed.teamName } : {}),
        ...(typeof parsed.seasonPoints === "number" ? { seasonPoints: parsed.seasonPoints } : {}),
        ...(typeof parsed.rank === "number" ? { rank: parsed.rank } : {}),
        ...(typeof parsed.teamCount === "number" ? { teamCount: parsed.teamCount } : {}),
      };
    }
    return null;
  } catch {
    return null;
  }
}

const scoringProfileStore =
  createLocalStorageStore<LeagueScoringProfile | null>({
    storageKey: "nhl-fantasy-scoring-profile-v1",
    changeEvent: "nhl-fantasy-scoring-profile-change",
    serverSnapshot: null,
    parse: parseScoringProfile,
    serialize: (profile) => (profile ? JSON.stringify(profile) : null),
  });

export function setLeagueScoringProfile(
  profile: LeagueScoringProfile | null
): void {
  scoringProfileStore.set(profile);
}

export function useLeagueScoringProfile(): LeagueScoringProfile | null {
  return scoringProfileStore.useStore();
}
