"use client";

import { useSearchParams } from "next/navigation";

/** Read live URL state and preserve other filters during a multi-field update. */
export function useQueryValue(
  key: string,
  fallback: string,
  valid?: (value: string) => boolean,
) {
  const raw = useSearchParams().get(key);
  const value = raw && (!valid || valid(raw)) ? raw : fallback;
  function setValue(next: string) {
    const url = new URL(window.location.href);
    if (!next || next === fallback) url.searchParams.delete(key);
    else url.searchParams.set(key, next);
    window.history.replaceState(null, "", url);
  }
  return [value, setValue] as const;
}
