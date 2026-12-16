"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid, Newspaper, Star, Trophy, Tv } from "lucide-react";
import { useWatchlist } from "@/lib/watchlist";
import { cn } from "@/lib/utils";
import { CLOSE_QUICK_VIEW_EVENT } from "./score-ticker-bar";

const MOBILE_TABS = [
  { label: "Scores", href: "/", exact: true, icon: LayoutGrid },
  { label: "Multi", href: "/multiview", icon: Tv },
  { label: "Fantasy", href: "/fantasy", icon: Star },
  { label: "Standings", href: "/standings", icon: Trophy },
  { label: "News", href: "/news", icon: Newspaper },
];

export function MobileBottomNav() {
  const pathname = usePathname();
  const watchlist = useWatchlist();

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 backdrop-blur-md md:hidden"
      style={{
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
        viewTransitionName: "mobile-nav",
      }}
    >
      <div className="grid h-14 grid-cols-5 items-center px-1">
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = tab.exact
            ? pathname === tab.href
            : pathname === tab.href || pathname?.startsWith(`${tab.href}/`);

          return (
            <Link
              key={tab.href}
              href={tab.href}
              onClick={() => {
                if (tab.href === "/" && typeof window !== "undefined") {
                  window.dispatchEvent(new Event(CLOSE_QUICK_VIEW_EVENT));
                }
              }}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-md text-[0.625rem] font-semibold transition-colors",
                active
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 h-0.5 w-8 rounded-full bg-primary"
                />
              )}
              <span className="relative">
                <Icon className="size-4.5" />
                {tab.href === "/fantasy" && watchlist.length > 0 && (
                  <span className="absolute -right-2 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-primary px-0.5 text-[0.5625rem] font-bold text-primary-foreground tabular-nums">
                    {watchlist.length}
                  </span>
                )}
              </span>
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
