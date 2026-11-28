"use client";

import { useEffect, useState } from "react";
import { Link, Button } from "@heroui/react";
import { mutate } from "swr";

const THEME_STORAGE_KEY = "nhl-scoreboard-theme";

function NavbarTop() {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    const prefersDark =
      saved === "dark" ||
      (!saved &&
        window.matchMedia &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);

    setIsDark(prefersDark);
    document.documentElement.classList.toggle("dark", prefersDark);
    document.documentElement.classList.toggle("light", !prefersDark);
  }, []);

  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    document.documentElement.classList.toggle("dark", nextDark);
    document.documentElement.classList.toggle("light", !nextDark);
    window.localStorage.setItem(
      THEME_STORAGE_KEY,
      nextDark ? "dark" : "light"
    );
  };

  const handleRefresh = () => {
    mutate(
      (key) => typeof key === "string" && key.startsWith("/api/scores"),
      undefined,
      { revalidate: true }
    );
  };

  return (
    <nav className="sticky top-0 z-40 flex h-14 w-full items-center justify-between border-b border-neutral-200/80 dark:border-neutral-800/90 bg-white/85 dark:bg-neutral-950/85 px-3 sm:px-5 lg:px-6 backdrop-blur-md transition-colors">
      <div className="flex items-center gap-4 text-sm font-medium">
        <Link href="/" className="text-neutral-800 dark:text-neutral-200">
          Home
        </Link>
      </div>

      <div className="flex items-center gap-2 text-xs sm:text-sm font-bold tracking-wider uppercase text-neutral-900 dark:text-neutral-100">
        <span>NHL Scoreboard</span>
      </div>

      <div className="flex items-center justify-end gap-1.5">
        <Button
          size="sm"
          variant="bordered"
          className="h-7 rounded-md border-neutral-300 dark:border-neutral-700 text-xs text-neutral-800 dark:text-neutral-200"
          onPress={toggleTheme}
        >
          {isDark ? "Light" : "Dark"}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="h-7 rounded-md text-xs text-neutral-800 dark:text-neutral-200"
          onPress={handleRefresh}
        >
          Refresh
        </Button>
      </div>
    </nav>
  );
}

export default NavbarTop;