"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { ChevronDown, Menu, Moon, RefreshCw, Sun } from "lucide-react";
import { mutate } from "swr";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { SCORES_API_PREFIX } from "@/lib/cacheKeys";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";
import { GoalAlertsPopover } from "./goal-alerts-popover";
import { NAV_ITEMS } from "./nav-config";
import { QuickSearchDialog } from "./quick-search-dialog";
import { CLOSE_QUICK_VIEW_EVENT } from "./score-ticker-bar";

function dismissQuickViewModal() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(CLOSE_QUICK_VIEW_EVENT));
  }
}

function RinkMark({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className={cn("size-5 shrink-0", className)}
    >
      <rect
        x="2"
        y="4.5"
        width="20"
        height="15"
        rx="5.5"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <line
        x1="12"
        y1="4.5"
        x2="12"
        y2="19.5"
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

function isRouteActive(
  pathname: string | null,
  href: string,
  exact?: boolean
): boolean {
  if (!pathname) return false;
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function DesktopNavLinks() {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const primaryItems = NAV_ITEMS.filter((i) => !i.secondary);
  const secondaryItems = NAV_ITEMS.filter((i) => i.secondary);
  const hasActiveSecondary = secondaryItems.some((i) =>
    isRouteActive(pathname, i.href, i.exact)
  );

  return (
    <>
      {/* Full inline nav on xl+ screens */}
      <div className="hidden items-center gap-0.5 xl:flex">
        {NAV_ITEMS.map((item) => {
          const active = isRouteActive(pathname, item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={item.href === "/" ? dismissQuickViewModal : undefined}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex h-8 items-center rounded-md px-2.5 text-xs font-semibold tracking-tight transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
              )}
            >
              {item.shortLabel ?? item.label}
            </Link>
          );
        })}
      </div>

      {/* Compact primary + More popover on lg screens (1024px–1279px) */}
      <div className="flex items-center gap-0.5 xl:hidden">
        {primaryItems.map((item) => {
          const active = isRouteActive(pathname, item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={item.href === "/" ? dismissQuickViewModal : undefined}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex h-8 items-center rounded-md px-2 text-xs font-semibold tracking-tight transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
              )}
            >
              {item.shortLabel ?? item.label}
            </Link>
          );
        })}

        <Popover open={moreOpen} onOpenChange={setMoreOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className={cn(
                "inline-flex h-8 cursor-pointer items-center gap-1 rounded-md px-2 text-xs font-semibold tracking-tight transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                hasActiveSecondary
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
              )}
            >
              More
              <ChevronDown className="size-3" />
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-40 p-1.5">
            <div className="flex flex-col gap-0.5">
              {secondaryItems.map((item) => {
                const active = isRouteActive(pathname, item.href, item.exact);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={cn(
                      "rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors",
                      active
                        ? "bg-secondary text-foreground"
                        : "text-muted-foreground hover:bg-accent hover:text-foreground"
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </>
  );
}

function DesktopNavFallback() {
  return (
    <>
      {NAV_ITEMS.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="inline-flex h-8 items-center rounded-md px-2.5 text-xs font-semibold tracking-tight text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          {item.label}
        </Link>
      ))}
    </>
  );
}

function MobileNavLinks({ onNavigate }: { onNavigate: () => void }) {
  const pathname = usePathname();
  return (
    <>
      {NAV_ITEMS.map((item) => {
        const active = isRouteActive(pathname, item.href, item.exact);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => {
              if (item.href === "/") dismissQuickViewModal();
              onNavigate();
            }}
            className={cn(
              "flex h-10 items-center rounded-lg px-3 text-sm font-medium transition-colors",
              active
                ? "bg-secondary text-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-foreground"
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </>
  );
}

export function AppHeader() {
  const isDark = useIsDarkTheme();
  const { setTheme } = useTheme();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleToggleTheme = () => {
    setTheme(isDark ? "light" : "dark");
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
    <header className="sticky top-0 z-40 w-full border-b border-border bg-card/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 w-full max-w-[1440px] items-center justify-between gap-3 px-3 sm:px-5 lg:px-6">
        <div className="flex min-w-0 items-center gap-5">
          <Link
            href="/"
            onClick={dismissQuickViewModal}
            className="inline-flex min-w-0 items-center gap-2.5 rounded-lg py-1 text-foreground outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary">
              <RinkMark className="size-4.5" />
            </span>
            <span className="flex flex-col leading-none">
              <span className="truncate text-sm font-bold tracking-tight">
                NHL Live
              </span>
              <span className="hidden text-[10px] font-medium text-muted-foreground sm:block">
                Scoreboard & Game Center
              </span>
            </span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-0.5 lg:flex"
          >
            <Suspense fallback={<DesktopNavFallback />}>
              <DesktopNavLinks />
            </Suspense>
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <QuickSearchDialog />

          <GoalAlertsPopover />

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isRefreshing}
                aria-label="Refresh scores"
                onClick={handleRefresh}
                className="gap-1.5"
              >
                <RefreshCw
                  className={cn(
                    "size-4",
                    isRefreshing && "animate-spin motion-reduce:animate-none"
                  )}
                />
                <span className="hidden sm:inline">Refresh</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Refresh live scores</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={
                  isDark ? "Switch to light mode" : "Switch to dark mode"
                }
                onClick={handleToggleTheme}
                className="gap-1.5"
              >
                {isDark ? (
                  <Sun className="size-4" />
                ) : (
                  <Moon className="size-4" />
                )}
                <span className="hidden sm:inline">
                  {isDark ? "Light" : "Dark"}
                </span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {isDark ? "Switch to light theme" : "Switch to dark theme"}
            </TooltipContent>
          </Tooltip>

          {NAV_ITEMS.length > 1 && (
            <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Open navigation menu"
                  className="lg:hidden"
                >
                  <Menu className="size-4" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right">
                <SheetHeader>
                  <SheetTitle>Navigation</SheetTitle>
                </SheetHeader>
                <nav className="flex flex-col gap-1 px-4">
                  <Suspense fallback={null}>
                    <MobileNavLinks
                      onNavigate={() => setMobileMenuOpen(false)}
                    />
                  </Suspense>
                </nav>
              </SheetContent>
            </Sheet>
          )}
        </div>
      </div>
    </header>
  );
}
