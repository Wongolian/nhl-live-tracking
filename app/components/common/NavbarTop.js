"use client";

import { useState } from "react";
import NextLink from "next/link";
import { Button } from "@heroui/react";
import { mutate } from "swr";
import { SCORES_API_PREFIX } from "../../lib/cacheKeys";
import { setStoredTheme, useIsDarkTheme } from "../../lib/useThemeState";

function RinkMark() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="size-5 shrink-0 text-accent"
    >
      <rect
        x="2"
        y="5"
        width="20"
        height="14"
        rx="5"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <line
        x1="12"
        y1="5"
        x2="12"
        y2="19"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <circle
        cx="12"
        cy="12"
        r="2.75"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      className="size-4 shrink-0"
    >
      <circle cx="10" cy="10" r="3.5" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M10 2.5V4M10 16v1.5M2.5 10H4M16 10h1.5M4.7 4.7l1.06 1.06M14.24 14.24l1.06 1.06M15.3 4.7l-1.06 1.06M5.76 14.24 4.7 15.3"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      className="size-4 shrink-0"
    >
      <path
        d="M16.5 12.1A6.5 6.5 0 0 1 7.9 3.5a6.5 6.5 0 1 0 8.6 8.6Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function RefreshIcon({ spinning }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      className={
        spinning
          ? "size-4 shrink-0 animate-spin motion-reduce:animate-none"
          : "size-4 shrink-0"
      }
    >
      <path
        d="M16.25 10a6.25 6.25 0 1 1-1.6-4.18M16.25 3.75v2.75H13.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function NavbarTop() {
  const isDark = useIsDarkTheme(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const toggleTheme = () => {
    setStoredTheme(!isDark);
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await mutate(
        (key) => typeof key === "string" && key.startsWith(SCORES_API_PREFIX),
        undefined,
        { revalidate: true }
      );
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <nav
      aria-label="Primary navigation"
      className="sticky top-0 z-40 w-full border-b border-separator bg-surface/85 backdrop-blur-md"
    >
      <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-2 px-3 sm:px-5 lg:px-6">
        <NextLink
          href="/"
          className="link no-underline inline-flex min-w-0 items-center gap-2 text-sm font-semibold tracking-tight text-foreground"
        >
          <RinkMark />
          <span className="truncate">NHL Scoreboard</span>
        </NextLink>

        <div className="flex shrink-0 items-center justify-end gap-1.5 sm:gap-2">
          <Button
            size="sm"
            variant="outline"
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            onPress={toggleTheme}
          >
            {isDark ? <SunIcon /> : <MoonIcon />}
            <span className="hidden sm:inline">{isDark ? "Light" : "Dark"}</span>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            isPending={isRefreshing}
            aria-label="Refresh scores"
            onPress={handleRefresh}
          >
            <RefreshIcon spinning={isRefreshing} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        </div>
      </div>
    </nav>
  );
}

export default NavbarTop;
