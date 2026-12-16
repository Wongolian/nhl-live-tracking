"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu, RefreshCw } from "lucide-react";
import { mutate } from "swr";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { useFavoriteTeam } from "@/lib/favorites";
import { getTeamBarColor, getTeamByAbbrev } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";
import { GoalAlertsPopover } from "./goal-alerts-popover";
import { NAV_ITEMS, TOP_NAV_ENTRIES, type NavGroup } from "./nav-config";
import { QuickSearchDialog } from "./quick-search-dialog";
import { CLOSE_QUICK_VIEW_EVENT } from "./score-ticker-bar";
import { SettingsPopover } from "./settings-popover";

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

function DesktopNavDropdown({
  group,
  pathname,
}: {
  group: NavGroup;
  pathname: string | null;
}) {
  const hasActiveChild = group.items.some((i) =>
    isRouteActive(pathname, i.href, i.exact)
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            "group inline-flex h-8 cursor-pointer items-center gap-1 rounded-md px-2.5 text-xs font-semibold tracking-tight transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-secondary data-[state=open]:text-foreground",
            hasActiveChild
              ? "bg-secondary text-foreground"
              : "text-muted-foreground hover:bg-accent hover:text-foreground"
          )}
        >
          {group.label}
          <ChevronDown className="size-3 transition-transform duration-150 group-data-[state=open]:rotate-180" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64 p-1.5">
        <DropdownMenuGroup>
          {group.items.map((item) => {
            const active = isRouteActive(pathname, item.href, item.exact);
            return (
              <DropdownMenuItem
                key={item.href}
                asChild
                className={cn(
                  "flex cursor-pointer flex-col items-start gap-0.5 rounded-md px-2.5 py-2",
                  active && "bg-secondary text-foreground"
                )}
              >
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                >
                  <span className="text-xs font-semibold">{item.label}</span>
                  {item.description && (
                    <span className="text-[0.6875rem] text-muted-foreground">
                      {item.description}
                    </span>
                  )}
                </Link>
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function DesktopNavLinks() {
  const pathname = usePathname();

  return (
    <div className="flex items-center gap-0.5">
      {TOP_NAV_ENTRIES.map((entry) => {
        if (entry.kind === "group") {
          return (
            <DesktopNavDropdown
              key={entry.group.id}
              group={entry.group}
              pathname={pathname}
            />
          );
        }

        const item = entry.item;
        const active =
          isRouteActive(pathname, item.href, item.exact) ||
          (item.href === "/fantasy" && pathname === "/watchlist");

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
  );
}

function DesktopNavFallback() {
  return (
    <div className="flex items-center gap-0.5">
      {TOP_NAV_ENTRIES.map((entry) =>
        entry.kind === "link" ? (
          <Link
            key={entry.item.href}
            href={entry.item.href}
            className="inline-flex h-8 items-center rounded-md px-2.5 text-xs font-semibold tracking-tight text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            {entry.item.label}
          </Link>
        ) : (
          <span
            key={entry.group.id}
            className="inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-semibold tracking-tight text-muted-foreground"
          >
            {entry.group.label}
            <ChevronDown className="size-3" />
          </span>
        )
      )}
    </div>
  );
}

function MobileNavLinks({ onNavigate }: { onNavigate: () => void }) {
  const pathname = usePathname();
  return (
    <div className="flex flex-col gap-3">
      {TOP_NAV_ENTRIES.map((entry) => {
        if (entry.kind === "link") {
          const item = entry.item;
          const active =
            isRouteActive(pathname, item.href, item.exact) ||
            (item.href === "/fantasy" && pathname === "/watchlist");
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => {
                if (item.href === "/") dismissQuickViewModal();
                onNavigate();
              }}
              className={cn(
                "flex h-10 items-center rounded-lg px-3 text-sm font-semibold transition-colors",
                active
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
              )}
            >
              {item.label}
            </Link>
          );
        }

        return (
          <div key={entry.group.id} className="space-y-1">
            <p className="px-3 text-[0.6875rem] font-semibold uppercase tracking-wider text-muted-foreground">
              {entry.group.label}
            </p>
            <div className="flex flex-col gap-0.5">
              {entry.group.items.map((item) => {
                const active = isRouteActive(pathname, item.href, item.exact);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    className={cn(
                      "flex h-9 items-center rounded-lg px-3 text-sm font-medium transition-colors",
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
          </div>
        );
      })}
    </div>
  );
}

function FavoriteBrandStripe() {
  const fav = useFavoriteTeam();
  const isDark = useIsDarkTheme();
  const team = fav ? getTeamByAbbrev(fav) : null;
  if (!team) return null;

  const primary = getTeamBarColor(team.abbrev, isDark);
  const secondary = team.secondaryColor || primary;

  return (
    <div
      aria-hidden="true"
      className="h-[3px] w-full"
      style={{
        background: `linear-gradient(90deg, ${primary}, ${secondary})`,
      }}
    />
  );
}

export function AppHeader() {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const favoriteTeam = useFavoriteTeam();
  const isDark = useIsDarkTheme();
  const favBrandColor = favoriteTeam
    ? getTeamBarColor(favoriteTeam, isDark)
    : null;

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
    <header
      className="sticky top-0 z-40 w-full border-b border-border bg-card/90 backdrop-blur-md"
      style={{ viewTransitionName: "site-header" }}
    >
      <FavoriteBrandStripe />
      <div className="mx-auto flex h-14 w-full max-w-360 items-center justify-between gap-3 px-3 sm:px-5 lg:px-6">
        <div className="flex min-w-0 items-center gap-5">
          <Link
            href="/"
            onClick={dismissQuickViewModal}
            className="inline-flex min-w-0 items-center gap-2.5 rounded-lg py-1 text-foreground outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span
              className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary transition-colors"
              style={
                favBrandColor
                  ? {
                      backgroundColor: `${favBrandColor}24`,
                      color: favBrandColor,
                    }
                  : undefined
              }
            >
              <RinkMark className="size-4.5" />
            </span>
            <span className="flex flex-col leading-none">
              <span className="truncate text-sm font-bold tracking-tight">
                NHL Live
              </span>
              <span className="hidden text-[0.625rem] font-medium text-muted-foreground sm:block">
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
                size="icon-sm"
                disabled={isRefreshing}
                aria-label="Refresh scores"
                onClick={handleRefresh}
              >
                <RefreshCw
                  className={cn(
                    "size-4",
                    isRefreshing && "animate-spin motion-reduce:animate-none"
                  )}
                />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Refresh live scores</TooltipContent>
          </Tooltip>

          <SettingsPopover />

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
