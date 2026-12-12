"use client";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

function useIsHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );
}

interface LocalDateTimeProps {
  iso?: string | null;
  options: Intl.DateTimeFormatOptions;
  fallback?: string;
  className?: string;
}

/**
 * Formats an ISO timestamp in the visitor's local timezone after hydration.
 * Renders a deterministic UTC string during SSR/first paint via useSyncExternalStore
 * so client and server markup never diverge under Next.js streaming/cacheComponents.
 */
export function LocalDateTime({
  iso,
  options,
  fallback = "",
  className,
}: LocalDateTimeProps) {
  const hydrated = useIsHydrated();

  if (!iso) {
    return fallback ? <span className={className}>{fallback}</span> : null;
  }

  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return fallback ? <span className={className}>{fallback}</span> : null;
  }

  const formatted = hydrated
    ? new Intl.DateTimeFormat(undefined, options).format(parsed)
    : new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(
        parsed
      );

  return (
    <time dateTime={iso} className={className} suppressHydrationWarning>
      {formatted}
    </time>
  );
}
