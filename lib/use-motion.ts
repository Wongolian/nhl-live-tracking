"use client";

import { useState, useSyncExternalStore } from "react";

const query = "(prefers-reduced-motion: reduce)";

function subscribe(notify: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}

export function useReducedMotion() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => true
  );
}

export function useMotionPlayback(enabled = true) {
  const reduced = useReducedMotion();
  const [manual, setManual] = useState<boolean | null>(null);
  return [manual ?? (enabled && !reduced), setManual] as const;
}
