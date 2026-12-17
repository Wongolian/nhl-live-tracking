"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NAV_ITEMS } from "./nav-config";
import { GoalAlertsPopover } from "./goal-alerts-popover";
import { QuickSearchDialog } from "./quick-search-dialog";
import { SettingsPopover } from "./settings-popover";
import { CLOSE_QUICK_VIEW_EVENT } from "./score-ticker-bar";

const primary = ["/", "/standings", "/teams", "/leaders", "/news"];
const links = [
  ...NAV_ITEMS,
  { href: "/watchlist", label: "Watchlist" },
  { href: "/widget", label: "iCUE widget" },
];

function dismiss() {
  window.dispatchEvent(new Event(CLOSE_QUICK_VIEW_EVENT));
}

export function AppHeader() {
  const path = usePathname();
  const active = (href: string) => path === href || path.startsWith(href + "/");
  return (
    <header className="mast">
      <div className="wrap flex h-16 items-center gap-4 lg:gap-10">
        <Link
          href="/"
          onClick={dismiss}
          className="wordmark"
          aria-label="Rinkside scores"
        >
          <svg viewBox="0 0 50 36" width="42" aria-hidden="true">
            <path
              fill="currentColor"
              d="M10 6h24v4H10zm-6 8h22v4H4zm-4 8h16v4H0z"
            />
            <g
              transform="rotate(-22 31 18)"
              fill="currentColor"
              stroke="#0a1422"
              strokeWidth="2"
            >
              <path d="M14 12v12a17 7 0 0 0 34 0V12" />
              <ellipse cx="31" cy="12" rx="17" ry="7" />
            </g>
          </svg>
          RINKSIDE
        </Link>
        <nav
          aria-label="Main"
          className="hidden h-full items-stretch gap-6 lg:flex"
        >
          {links
            .filter((item) => primary.includes(item.href))
            .map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                onClick={dismiss}
                aria-current={active(href) ? "page" : undefined}
              >
                {href === "/news" ? "News" : label}
              </Link>
            ))}
        </nav>
        <div className="mast-tools ml-auto flex items-center gap-1 sm:gap-2">
          <QuickSearchDialog />
          <GoalAlertsPopover />
          <SettingsPopover />
          <DropdownMenu>
            <DropdownMenuTrigger className="more" aria-label="All sections">
              <Menu className="size-5 lg:hidden" />
              <span className="hidden items-center gap-1 lg:flex">
                More <ChevronDown size={14} />
              </span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuGroup>
                {links.map(({ href, label }) => (
                  <DropdownMenuItem key={href} asChild>
                    <Link
                      href={href}
                      onClick={dismiss}
                      aria-current={active(href) ? "page" : undefined}
                    >
                      {label}
                    </Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
