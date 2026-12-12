"use client";

import { createLocalStorageStore } from "@/lib/local-storage-store";

const favoriteStore = createLocalStorageStore<string | null>({
  storageKey: "nhl-favorite-team",
  changeEvent: "nhl-favorite-team-change",
  serverSnapshot: null,
  parse: (raw) => raw || null,
  serialize: (val) => (val ? val.trim().toUpperCase() : null),
});

/** Saves or clears the pinned favorite team 3-letter code in localStorage. */
export function setStoredFavoriteTeam(abbrev: string | null): void {
  const normalized = abbrev ? abbrev.trim().toUpperCase() : null;
  favoriteStore.set(normalized || null);
}

/** Reactive client store for the user's pinned NHL team abbreviation (`null` on SSR). */
export function useFavoriteTeam(): string | null {
  return favoriteStore.useStore();
}
