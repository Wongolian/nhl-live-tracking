"use client";

import { useSyncExternalStore } from "react";

const FAVORITE_TEAM_KEY = "nhl-favorite-team";
const FAVORITE_CHANGE_EVENT = "nhl-favorite-team-change";

function getFavoriteSnapshot(): string | null {
  try {
    return window.localStorage.getItem(FAVORITE_TEAM_KEY) || null;
  } catch {
    return null;
  }
}

function getFavoriteServerSnapshot(): string | null {
  return null;
}

function subscribeFavorite(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  window.addEventListener(FAVORITE_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(FAVORITE_CHANGE_EVENT, callback);
  };
}

export function setStoredFavoriteTeam(abbrev: string | null): void {
  try {
    if (abbrev) {
      window.localStorage.setItem(
        FAVORITE_TEAM_KEY,
        abbrev.trim().toUpperCase()
      );
    } else {
      window.localStorage.removeItem(FAVORITE_TEAM_KEY);
    }
  } catch {
    // Ignore storage failures in private/restricted contexts
  }
  window.dispatchEvent(new Event(FAVORITE_CHANGE_EVENT));
}

export function useFavoriteTeam(): string | null {
  return useSyncExternalStore(
    subscribeFavorite,
    getFavoriteSnapshot,
    getFavoriteServerSnapshot
  );
}
