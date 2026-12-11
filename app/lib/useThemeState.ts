"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";

const THEME_STORAGE_KEY = "nhl-scoreboard-theme";
const THEME_CHANGE_EVENT = "nhl-scoreboard-theme-change";

export function applyTheme(isDark: boolean): void {
  const theme = isDark ? "dark" : "light";
  const root = document.documentElement;
  root.classList.toggle("dark", isDark);
  root.classList.toggle("light", !isDark);
  root.setAttribute("data-theme", theme);
}

function getThemeSnapshot(): boolean {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "dark") return true;
    if (saved === "light") return false;
    return Boolean(
      window.matchMedia &&
        window.matchMedia("(prefers-color-scheme: dark)").matches
    );
  } catch {
    return false;
  }
}

function getThemeServerSnapshot(): boolean {
  return false;
}

function subscribeTheme(callback: () => void): () => void {
  const media = window.matchMedia?.("(prefers-color-scheme: dark)");
  window.addEventListener("storage", callback);
  window.addEventListener(THEME_CHANGE_EVENT, callback);
  media?.addEventListener?.("change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(THEME_CHANGE_EVENT, callback);
    media?.removeEventListener?.("change", callback);
  };
}

export function setStoredTheme(nextDark: boolean): void {
  applyTheme(nextDark);
  try {
    window.localStorage.setItem(
      THEME_STORAGE_KEY,
      nextDark ? "dark" : "light"
    );
  } catch {
    // Ignore storage errors in restricted contexts
  }
  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
}

export function useIsDarkTheme(syncDom = false): boolean {
  const isDark = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getThemeServerSnapshot
  );

  useLayoutEffect(() => {
    if (syncDom) {
      applyTheme(isDark);
    }
  }, [isDark, syncDom]);

  return isDark;
}
