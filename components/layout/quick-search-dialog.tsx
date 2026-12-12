"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Compass, Search, Trophy, Users } from "lucide-react";
import useSWR from "swr";
import type { QuickSearchPayload } from "@/app/api/search/route";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SEARCH_INDEX_KEY } from "@/lib/cacheKeys";
import { jsonFetcher } from "@/lib/fetcher";
import { getAllTeams, getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { NAV_ITEMS } from "./nav-config";

const ALL_TEAMS = getAllTeams();

export function QuickSearchDialog() {
  const router = useRouter();
  const isDark = useIsDarkTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  // Lazy-fetch live games + top league leaders only when search is opened
  const { data } = useSWR<QuickSearchPayload>(
    open ? SEARCH_INDEX_KEY : null,
    jsonFetcher,
    {
      revalidateOnFocus: false,
      dedupingInterval: 60000,
    }
  );

  // Global Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const q = query.trim().toLowerCase();

  const matchingPages = useMemo(
    () =>
      NAV_ITEMS.filter(
        (item) => !q || item.label.toLowerCase().includes(q)
      ),
    [q]
  );

  const matchingTeams = useMemo(() => {
    if (!q) return ALL_TEAMS.slice(0, 6);
    return ALL_TEAMS.filter(
      (t) =>
        t.fullName.toLowerCase().includes(q) ||
        t.abbrev.toLowerCase().includes(q) ||
        t.division.toLowerCase().includes(q)
    ).slice(0, 8);
  }, [q]);

  const matchingPlayers = useMemo(() => {
    const list = data?.players ?? [];
    if (!q) return list.slice(0, 5);
    return list
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.teamAbbrev.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [data?.players, q]);

  const matchingGames = useMemo(() => {
    const list = data?.games ?? [];
    if (!q) return list.slice(0, 4);
    return list
      .filter(
        (g) =>
          g.awayAbbrev.toLowerCase().includes(q) ||
          g.homeAbbrev.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [data?.games, q]);

  const go = (href: string) => {
    setOpen(false);
    setQuery("");
    router.push(href);
  };

  const hasResults =
    matchingPages.length > 0 ||
    matchingTeams.length > 0 ||
    matchingPlayers.length > 0 ||
    matchingGames.length > 0;

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        aria-label="Quick search (Ctrl+K)"
        className="gap-2 text-muted-foreground hover:text-foreground"
      >
        <Search className="size-3.5" />
        <span className="hidden text-xs md:inline">Search teams, players…</span>
        <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[0.625rem] font-medium text-muted-foreground lg:inline">
          ⌘K
        </kbd>
      </Button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setQuery("");
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="top-[12%] max-w-xl translate-y-0 gap-0 overflow-hidden p-0"
        >
          <DialogTitle className="sr-only">Quick Search</DialogTitle>
          <div className="flex items-center gap-2 border-b border-border px-3.5 py-2.5">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <Input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Jump to a team, player, game, or section…"
              className="h-8 border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0"
            />
            <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[0.625rem] text-muted-foreground">
              ESC
            </kbd>
          </div>

          <div className="max-h-[65dvh] space-y-4 overflow-y-auto p-3">
            {!hasResults && (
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
                  {matchingPages.map((page) => (
                    <button
                      key={page.href}
                      type="button"
                      onClick={() => go(page.href)}
                      className="flex h-8 cursor-pointer items-center justify-center rounded-lg border border-border bg-muted/40 px-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-accent"
                    >
                      {page.label}
                    </button>
                  ))}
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
                  {matchingTeams.map((team) => (
                    <button
                      key={team.abbrev}
                      type="button"
                      onClick={() => go(`/teams/${team.abbrev}`)}
                      className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-accent"
                    >
                      <Image
                        src={getTeamLogoUrl(
                          team.abbrev,
                          isDark ? "dark" : "light"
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
                  ))}
                </div>
              </div>
            )}

            {matchingPlayers.length > 0 && (
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 px-2 text-[0.625rem] font-semibold uppercase tracking-wider text-muted-foreground">
                  <Trophy className="size-3" />
                  Top Players
                </div>
                <div className="space-y-0.5">
                  {matchingPlayers.map((player) => (
                    <button
                      key={player.id}
                      type="button"
                      onClick={() => go(`/player/${player.id}`)}
                      className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-accent"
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
                      <Badge variant="outline" className="tabular-nums text-[0.625rem]">
                        {player.statHint}
                      </Badge>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {matchingGames.length > 0 && (
              <div className="space-y-1">
                <div className="px-2 text-[0.625rem] font-semibold uppercase tracking-wider text-muted-foreground">
                  Today&apos;s Games
                </div>
                <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                  {matchingGames.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => go(`/game/${g.id}`)}
                      className="flex cursor-pointer items-center justify-between rounded-lg border border-border px-2.5 py-2 text-xs transition-colors hover:bg-accent"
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
                  ))}
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
