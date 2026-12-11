"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";

const noopSubscribe = () => () => {};

function useIsHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );
}

export function useIsDarkTheme(defaultDark = false): boolean {
  const { resolvedTheme } = useTheme();
  const hydrated = useIsHydrated();
  if (!hydrated) return defaultDark;
  return resolvedTheme === "dark";
}
