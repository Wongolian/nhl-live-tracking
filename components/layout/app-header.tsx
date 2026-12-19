"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu,
  Radio,
  ListOrdered,
  Shield,
  Trophy,
  Newspaper,
  ChartNoAxesColumn,
  Gauge,
  Columns2,
  Sparkles,
  PanelsTopLeft,
  Bookmark,
  Monitor,
  type LucideIcon,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { jersey } from "@/lib/jersey";
import { getTeamByAbbrev } from "@/lib/teams";
import { useFavoriteTeam } from "@/lib/favorites";
import { TeamLogoBadge } from "@/components/ui/team-logo-badge";
import { NAV_ITEMS } from "./nav-config";
import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { Search, Bell, BellRing, Settings } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useGoalAlertsConfig } from "@/lib/goal-alerts";

const QuickSearchDialog = dynamic(
  () => import("./quick-search-dialog").then((m) => m.QuickSearchDialog),
  { ssr: false },
);
const SettingsPopover = dynamic(
  () => import("./settings-popover").then((m) => m.SettingsPopover),
  { ssr: false },
);
const GoalAlertsPopover = dynamic(
  () => import("./goal-alerts-popover").then((m) => m.GoalAlertsPopover),
  { ssr: false },
);
function Tools() {
  const path = usePathname();
  const [scores, openScores] = useState(false);
  const [search, show] = useState(false);
  const [alert, setAlert] = useState(false);
  const [settings, configure] = useState(false);
  const { enabled } = useGoalAlertsConfig();
  useEffect(() => {
    function handle(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        show((v) => !v);
      }
    }
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, []);
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        aria-label="Search teams, players… ⌘K" aria-keyshortcuts="Control+k Meta+k"
        onClick={() => show(true)}
      >
        <Search />
        <span className="hidden md:inline">Search teams, players…</span>
        <kbd className="hidden rounded border px-1 text-xs lg:inline">⌘K</kbd>
      </Button>
      {path !== "/" && (
        <Dialog open={scores} onOpenChange={openScores}>
          <DialogTrigger asChild>
            <Button variant="outline" aria-label="Open scores">
              <Radio aria-hidden="true" />
              <span className="hidden sm:inline">Scores</span>
            </Button>
          </DialogTrigger>
          <DialogContent aria-describedby={undefined} className="ot-panel">
            <DialogTitle>Today’s games</DialogTitle>
            {scores && <ScorePanel close={() => openScores(false)} />}
          </DialogContent>
        </Dialog>
      )}
      {search && <QuickSearchDialog setOpen={show} />}
      <Dialog open={alert} onOpenChange={setAlert}>
        <DialogTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Live goal notifications"
          >
            {enabled ? <BellRing /> : <Bell />}
          </Button>
        </DialogTrigger>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>Goal alerts</DialogTitle>
          {alert && <GoalAlertsPopover close={() => setAlert(false)} />}
        </DialogContent>
      </Dialog>
      <Dialog open={settings} onOpenChange={configure}>
        <DialogTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label="App settings">
            <Settings />
          </Button>
        </DialogTrigger>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>Settings</DialogTitle>
          {settings && <SettingsPopover />}
        </DialogContent>
      </Dialog>
    </>
  );
}
import { CLOSE_QUICK_VIEW_EVENT } from "./quick-view-event";
const ScorePanel = dynamic(() =>
  import("./score-panel").then((m) => m.ScorePanel),
);

const sections: [string, string[], LucideIcon[]][] = [
  [
    "League",
    ["/", "/multiview", "/standings", "/playoffs", "/teams", "/news"],
    [Radio, PanelsTopLeft, ListOrdered, Trophy, Shield, Newspaper],
  ],
  [
    "Analytics",
    ["/leaders", "/edge", "/compare"],
    [ChartNoAxesColumn, Gauge, Columns2],
  ],
  [
    "Personal",
    ["/fantasy", "/watchlist", "/widget"],
    [Sparkles, Bookmark, Monitor],
  ],
];
const links = [
  ...NAV_ITEMS,
  { href: "/watchlist", label: "Watchlist" },
  { href: "/widget", label: "Display" },
];
function dismiss() {
  window.dispatchEvent(new Event(CLOSE_QUICK_VIEW_EVENT));
}
export function AppHeader() {
  const path = usePathname(),
    favorite = useFavoriteTeam();
  const active = (href: string) => path === href || path.startsWith(href + "/");
  const logo = (
    <Link href="/" onClick={dismiss} className="ot-logo" translate="no">
      <svg
        width="37"
        height="37"
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
      >
        <g stroke="currentColor" strokeWidth="5" transform="rotate(36 20 20)">
          <ellipse cx="20" cy="20" rx="13" ry="18" />
          <path d="M20 11v18" />
        </g>
      </svg>
      Overtime
    </Link>
  );
  return (
    <>
      <aside
        className="ot-rail"
        data-following={!!favorite}
        style={jersey(favorite)}
      >
        {logo}
        <nav aria-label="Primary">
          {sections.map(([label, paths, icons]) => (
            <section key={label}>
              <h2>{label}</h2>
              {paths.map((href, i) => {
                const Icon = icons[i];
                return (
                  <Link
                    prefetch={false}
                    key={href}
                    href={href}
                    aria-current={active(href) ? "page" : undefined}
                    onClick={dismiss}
                  >
                    <Icon size={18} aria-hidden="true" />
                    {links.find((item) => item.href === href)?.label}
                  </Link>
                );
              })}
            </section>
          ))}
        </nav>
        <Link
          className="ot-club"
          href={favorite ? "/teams/" + favorite : "/teams"}
        >
          {favorite ? <TeamLogoBadge abbrev={favorite} /> : <Shield />}
          {favorite
            ? (getTeamByAbbrev(favorite)?.commonName ?? favorite)
            : "Choose a club"}
        </Link>
      </aside>
      <header className="ot-head">
        {logo}
        <div className="ot-tools">
          <Tools />
          <DropdownMenu>
            <DropdownMenuTrigger className="ot-more" aria-label="All sections">
              <Menu size={21} />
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
      </header>
    </>
  );
}
