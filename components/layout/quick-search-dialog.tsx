"use client";

import type { PlayerSearchResultItem } from "@/app/api/players/search/route";
import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Compass, Search, Trophy, Users } from "lucide-react";
import useSWR from "swr";
import type { QuickSearchPayload } from "@/app/api/search/route";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SEARCH_INDEX_KEY } from "@/lib/cacheKeys";
import { jsonFetcher } from "@/lib/fetcher";
import { getAllTeams, getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "./nav-config";

const ALL_TEAMS = getAllTeams();
const QUICK_PAGES = [
  ...NAV_ITEMS,
  { label: "iCUE Widget", href: "/widget", exact: true },
];

export function QuickSearchDialog({
  setOpen,
}: {
  setOpen: (open: boolean) => void;
}) {
  const router = useRouter();
  const isDark = useIsDarkTheme();
  const open = true;
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const itemRefs = useRef(new Map<string, HTMLButtonElement>());

  // Lazy-fetch live games + top league leaders only when search is opened
  const { data } = useSWR<QuickSearchPayload>(
    open ? SEARCH_INDEX_KEY : null,
    jsonFetcher,
    {
      revalidateOnFocus: false,
      dedupingInterval: 60000,
    },
  );

  const q = query.trim().toLowerCase();

  const matchingPages = useMemo(
    () =>
      QUICK_PAGES.filter((item) => !q || item.label.toLowerCase().includes(q)),
    [q],
  );

  const matchingTeams = useMemo(() => {
    if (!q) return ALL_TEAMS.slice(0, 6);
    return ALL_TEAMS.filter(
      (t) =>
        t.fullName.toLowerCase().includes(q) ||
        t.abbrev.toLowerCase().includes(q) ||
        t.division.toLowerCase().includes(q),
    ).slice(0, 8);
  }, [q]);

  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(q), 250);
    return () => window.clearTimeout(timer);
  }, [q]);
  const {
    data: lookup,
    error: searchError,
    isLoading: searching,
  } = useSWR<{ results: PlayerSearchResultItem[] }>(
    q.length >= 2 && q === debounced
      ? "/api/players/search?q=" + encodeURIComponent(q)
      : null,
    jsonFetcher,
    { revalidateOnFocus: false },
  );
  const matchingPlayers = useMemo(() => {
    const list = data?.players ?? [];
    if (!q) return list.slice(0, 5);
    const matches = list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.teamAbbrev.toLowerCase().includes(q),
    );
    const seen = new Set(matches.map((p) => p.id));
    for (const hit of lookup?.results ?? []) {
      const id = Number(hit.id);
      if (!seen.has(id))
        matches.push({
          ...hit,
          id,
          teamAbbrev: hit.teamAbbrev ?? "NHL",
          statHint: hit.active ? "" : "Inactive",
        });
      seen.add(id);
    }
    return matches.slice(0, 12);
  }, [data?.players, q, lookup]);

  const matchingGames = useMemo(() => {
    const list = data?.games ?? [];
    if (!q) return list.slice(0, 4);
    return list
      .filter(
        (g) =>
          g.awayAbbrev.toLowerCase().includes(q) ||
          g.homeAbbrev.toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [data?.games, q]);

  const go = (href: string) => {
    setOpen(false);
    setQuery("");
    setActiveIndex(0);
    router.push(href);
  };

  const flatItems = useMemo(() => {
    const items: { id: string; href: string }[] = [];
    for (const p of matchingPages) {
      items.push({ id: `qs-page-${p.href}`, href: p.href });
    }
    for (const t of matchingTeams) {
      items.push({ id: `qs-team-${t.abbrev}`, href: `/teams/${t.abbrev}` });
    }
    for (const p of matchingPlayers) {
      items.push({ id: `qs-player-${p.id}`, href: `/player/${p.id}` });
    }
    for (const g of matchingGames) {
      items.push({ id: `qs-game-${g.id}`, href: `/game/${g.id}` });
    }
    return items;
  }, [matchingPages, matchingTeams, matchingPlayers, matchingGames]);

  const clampedActiveIndex =
    flatItems.length === 0 ? -1 : Math.min(activeIndex, flatItems.length - 1);
  const activeItem =
    clampedActiveIndex >= 0 ? flatItems[clampedActiveIndex] : null;

  useEffect(() => {
    if (!activeItem) return;
    itemRefs.current.get(activeItem.id)?.scrollIntoView({ block: "nearest" });
  }, [activeItem]);

  const hasResults = flatItems.length > 0;

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) {
            setQuery("");
            setActiveIndex(0);
          }
        }}
      >
        <DialogContent
          aria-describedby={undefined}
          showCloseButton={false}
          className="top-[12%] max-w-xl translate-y-0 gap-0 overflow-hidden p-0"
        >
          <DialogTitle className="sr-only">Quick Search</DialogTitle>
          <div className="flex items-center gap-2 border-b border-border px-3.5 py-2.5">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <Input
              aria-label="Search Overtime"
              role="combobox"
              aria-expanded={open}
              aria-controls="quick-search-results"
              aria-activedescendant={activeItem?.id}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={(e) => {
                if (flatItems.length === 0) return;
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActiveIndex((prev) => (prev + 1) % flatItems.length);
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActiveIndex(
                    (prev) => (prev - 1 + flatItems.length) % flatItems.length,
                  );
                } else if (e.key === "Enter" && activeItem) {
                  e.preventDefault();
                  go(activeItem.href);
                }
              }}
              placeholder="Jump to a team, player, game, or section…"
              className="h-8 border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0"
            />
            <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[0.625rem] text-muted-foreground">
              ESC
            </kbd>
          </div>

          <div
            id="quick-search-results"
            role="listbox"
            className="max-h-[65dvh] space-y-4 overflow-y-auto p-3"
          >
            {!hasResults &&
              !searching &&
              !searchError &&
              (q.length < 2 || q === debounced) && (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  No matches for &ldquo;{query}&rdquo;.
                </p>
              )}

            {matchingPages.length > 0 && (
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 px-2 text-[0.625rem] font-semibold uppercase tracking-wider text-muted-foreground">
                  <Compass className="size-3" />
                  Sections
                </div>
                <div className="grid grid-cols-2 gap-1 sm:grid-cols-4">
                  {matchingPages.map((page) => {
                    const itemId = `qs-page-${page.href}`;
                    const isActive = activeItem?.id === itemId;
                    return (
                      <button
                        key={page.href}
                        id={itemId}
                        ref={(el) => {
                          if (el) itemRefs.current.set(itemId, el);
                          else itemRefs.current.delete(itemId);
                        }}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onClick={() => go(page.href)}
                        className={cn(
                          "flex h-8 cursor-pointer items-center justify-center rounded-lg border border-border bg-muted/40 px-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-accent",
                          isActive &&
                            "border-primary/60 bg-accent ring-1 ring-primary/40",
                        )}
                      >
                        {page.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {matchingTeams.length > 0 && (
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 px-2 text-[0.625rem] font-semibold uppercase tracking-wider text-muted-foreground">
                  <Users className="size-3" />
                  Teams
                </div>
                <div className="grid grid-cols-1 gap-0.5 sm:grid-cols-2">
                  {matchingTeams.map((team) => {
                    const itemId = `qs-team-${team.abbrev}`;
                    const isActive = activeItem?.id === itemId;
                    return (
                      <button
                        key={team.abbrev}
                        id={itemId}
                        ref={(el) => {
                          if (el) itemRefs.current.set(itemId, el);
                          else itemRefs.current.delete(itemId);
                        }}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onClick={() => go(`/teams/${team.abbrev}`)}
                        className={cn(
                          "flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-accent",
                          isActive && "bg-accent",
                        )}
                      >
                        <Image
                          src={getTeamLogoUrl(
                            team.abbrev,
                            isDark ? "dark" : "light",
                          )}
                          alt=""
                          width={20}
                          height={20}
                          unoptimized
                          className="size-5 shrink-0 object-contain"
                        />
                        <span className="min-w-0 flex-1 truncate font-semibold text-foreground">
                          {team.fullName}
                        </span>
                        <Badge variant="secondary" className="text-[0.625rem]">
                          {team.abbrev}
                        </Badge>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {(searchError || searching) && (
              <p
                role="status"
                className="px-4 py-2 text-xs text-muted-foreground"
              >
                {searchError
                  ? "Full player search unavailable. Showing local matches."
                  : "Searching players…"}
              </p>
            )}
            {matchingPlayers.length > 0 && (
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 px-2 text-[0.625rem] font-semibold uppercase tracking-wider text-muted-foreground">
                  <Trophy className="size-3" />
                  Top Players
                </div>
                <div className="space-y-0.5">
                  {matchingPlayers.map((player) => {
                    const itemId = `qs-player-${player.id}`;
                    const isActive = activeItem?.id === itemId;
                    return (
                      <button
                        key={player.id}
                        id={itemId}
                        ref={(el) => {
                          if (el) itemRefs.current.set(itemId, el);
                          else itemRefs.current.delete(itemId);
                        }}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onClick={() => go(`/player/${player.id}`)}
                        className={cn(
                          "flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-accent",
                          isActive && "bg-accent",
                        )}
                      >
                        <Avatar className="size-7 shrink-0">
                          <AvatarImage
                            src={player.headshot}
                            alt={player.name}
                            className="object-cover"
                          />
                          <AvatarFallback>{player.teamAbbrev}</AvatarFallback>
                        </Avatar>
                        <span className="min-w-0 flex-1 truncate font-semibold text-foreground">
                          {player.name}
                        </span>
                        <span className="text-[0.6875rem] text-muted-foreground">
                          {player.teamAbbrev} • {player.position}
                        </span>
                        <Badge
                          variant="outline"
                          className="tabular-nums text-[0.625rem]"
                        >
                          {player.statHint}
                        </Badge>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {matchingGames.length > 0 && (
              <div className="space-y-1">
                <div className="px-2 text-[0.625rem] font-semibold uppercase tracking-wider text-muted-foreground">
                  Today&apos;s Games
                </div>
                <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                  {matchingGames.map((g) => {
                    const itemId = `qs-game-${g.id}`;
                    const isActive = activeItem?.id === itemId;
                    return (
                      <button
                        key={g.id}
                        id={itemId}
                        ref={(el) => {
                          if (el) itemRefs.current.set(itemId, el);
                          else itemRefs.current.delete(itemId);
                        }}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onClick={() => go(`/game/${g.id}`)}
                        className={cn(
                          "flex cursor-pointer items-center justify-between rounded-lg border border-border px-2.5 py-2 text-xs transition-colors hover:bg-accent",
                          isActive && "border-primary/60 bg-accent",
                        )}
                      >
                        <span className="font-semibold text-foreground">
                          {g.awayAbbrev} @ {g.homeAbbrev}
                        </span>
                        <span className="tabular-nums text-muted-foreground">
                          {g.awayScore != null && g.homeScore != null
                            ? `${g.awayScore}–${g.homeScore}`
                            : (g.gameState ?? "")}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
