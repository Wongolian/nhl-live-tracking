"use client";

import { useSyncExternalStore } from "react";

export interface WatchedPlayer {
  id: string;
  name: string;
  teamAbbrev: string;
  position: string;
  headshot?: string;
}

const STORAGE_KEY = "nhl-player-watchlist-v1";
const CHANGE_EVENT = "nhl-player-watchlist-change";
const MAX_WATCHLIST = 24;

const EMPTY_LIST: WatchedPlayer[] = [];
let cachedRaw: string | null = null;
let cachedList: WatchedPlayer[] = EMPTY_LIST;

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

function getSnapshot(): WatchedPlayer[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedList;
    cachedRaw = raw;
    cachedList = parseList(raw);
    return cachedList;
  } catch {
    return EMPTY_LIST;
  }
}

function getServerSnapshot(): WatchedPlayer[] {
  return EMPTY_LIST;
}

function subscribe(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  window.addEventListener(CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CHANGE_EVENT, callback);
  };
}

function saveList(next: WatchedPlayer[]): void {
  const clamped = next.slice(0, MAX_WATCHLIST);
  try {
    const serialized = JSON.stringify(clamped);
    window.localStorage.setItem(STORAGE_KEY, serialized);
    cachedRaw = serialized;
    cachedList = clamped;
  } catch {
    cachedList = clamped;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function toggleWatchedPlayer(player: WatchedPlayer): boolean {
  const current = getSnapshot();
  const exists = current.some((p) => p.id === player.id);
  if (exists) {
    saveList(current.filter((p) => p.id !== player.id));
    return false;
  }
  saveList([player, ...current]);
  return true;
}

export function addWatchedPlayer(player: WatchedPlayer): void {
  const current = getSnapshot();
  if (current.some((p) => p.id === player.id)) return;
  saveList([player, ...current]);
}

export function removeWatchedPlayer(playerId: string): void {
  const current = getSnapshot();
  saveList(current.filter((p) => p.id !== playerId));
}

export function clearWatchlist(): void {
  saveList([]);
}

export function useWatchlist(): WatchedPlayer[] {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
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

const CATEGORIES_STORAGE_KEY = "nhl-watchlist-categories-v1";
const CATEGORIES_CHANGE_EVENT = "nhl-watchlist-categories-change";
const VALID_CAT_KEYS = new Set<FantasyCategoryKey>(
  FANTASY_CATEGORIES.map((c) => c.key)
);

let cachedCatRaw: string | null = null;
let cachedCategories: FantasyCategoryKey[] = DEFAULT_WATCHLIST_CATEGORIES;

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

function getCatSnapshot(): FantasyCategoryKey[] {
  try {
    const raw = window.localStorage.getItem(CATEGORIES_STORAGE_KEY);
    if (raw === cachedCatRaw) return cachedCategories;
    cachedCatRaw = raw;
    cachedCategories = parseCategories(raw);
    return cachedCategories;
  } catch {
    return DEFAULT_WATCHLIST_CATEGORIES;
  }
}

function getCatServerSnapshot(): FantasyCategoryKey[] {
  return DEFAULT_WATCHLIST_CATEGORIES;
}

function subscribeCategories(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  window.addEventListener(CATEGORIES_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CATEGORIES_CHANGE_EVENT, callback);
  };
}

export function setWatchlistCategories(keys: FantasyCategoryKey[]): void {
  const normalized = normalizeCategories(keys);
  try {
    const serialized = JSON.stringify(normalized);
    window.localStorage.setItem(CATEGORIES_STORAGE_KEY, serialized);
    cachedCatRaw = serialized;
    cachedCategories = normalized;
  } catch {
    cachedCategories = normalized;
  }
  window.dispatchEvent(new Event(CATEGORIES_CHANGE_EVENT));
}

export function toggleWatchlistCategory(key: FantasyCategoryKey): void {
  const current = getCatSnapshot();
  const exists = current.includes(key);
  if (exists && current.length <= 1) {
    return;
  }
  const next = exists ? current.filter((k) => k !== key) : [...current, key];
  setWatchlistCategories(next);
}

export function useWatchlistCategories(): FantasyCategoryKey[] {
  return useSyncExternalStore(
    subscribeCategories,
    getCatSnapshot,
    getCatServerSnapshot
  );
}
