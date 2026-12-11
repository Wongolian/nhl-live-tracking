"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { Check, ChevronDown, Search, Star, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { getAllTeams, getTeamByAbbrev, getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";

const ALL_TEAMS = getAllTeams();

interface FavoriteTeamPickerProps {
  favoriteTeam: string | null;
  onlyFavorite: boolean;
  onSelectFavorite: (abbrev: string | null) => void;
  onToggleOnlyFavorite: () => void;
  onClearFavorite: () => void;
}

export function FavoriteTeamPicker({
  favoriteTeam,
  onlyFavorite,
  onSelectFavorite,
  onToggleOnlyFavorite,
  onClearFavorite,
}: FavoriteTeamPickerProps) {
  const isDark = useIsDarkTheme();
  const [desktopOpen, setDesktopOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");

  const activeTeam = useMemo(
    () => getTeamByAbbrev(favoriteTeam),
    [favoriteTeam]
  );

  const filteredTeams = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ALL_TEAMS;
    return ALL_TEAMS.filter(
      (team) =>
        team.abbrev.toLowerCase().includes(q) ||
        team.commonName.toLowerCase().includes(q) ||
        team.fullName.toLowerCase().includes(q) ||
        team.division.toLowerCase().includes(q)
    );
  }, [query]);

  const activeLogo = activeTeam
    ? getTeamLogoUrl(activeTeam.abbrev, isDark ? "dark" : "light")
    : null;

  const handleChoose = (abbrev: string) => {
    onSelectFavorite(abbrev);
    setQuery("");
    setDesktopOpen(false);
    setMobileOpen(false);
  };

  const handleClear = () => {
    onClearFavorite();
    setQuery("");
    setDesktopOpen(false);
    setMobileOpen(false);
  };

  return (
    <div className="flex items-center gap-1.5">
      {/* Mobile bottom sheet trigger */}
      <div className="md:hidden">
        <Sheet
          open={mobileOpen}
          onOpenChange={(open) => {
            setMobileOpen(open);
            if (!open) setQuery("");
          }}
        >
          <SheetTrigger asChild>
            <Button
              type="button"
              variant={favoriteTeam ? "secondary" : "outline"}
              size="sm"
              className="gap-1.5"
              aria-label={
                favoriteTeam
                  ? `Favorite team: ${favoriteTeam}. Change favorite team`
                  : "Choose favorite team"
              }
            >
              {activeLogo ? (
                <Image
                  src={activeLogo}
                  alt=""
                  width={16}
                  height={16}
                  unoptimized
                  className="size-4 shrink-0 object-contain"
                />
              ) : (
                <Star className="size-3.5 text-muted-foreground" />
              )}
              <span>{favoriteTeam ?? "Favorite"}</span>
              <ChevronDown className="size-3.5 text-muted-foreground" />
            </Button>
          </SheetTrigger>

          <SheetContent side="bottom" className="gap-0 p-0">
            <SheetHeader className="border-b border-border pb-3">
              <SheetTitle>Choose favorite team</SheetTitle>
            </SheetHeader>

            <div className="p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search team, city, or division…"
                  aria-label="Filter NHL teams"
                  className="pl-8 pr-8 text-sm"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setQuery("")}
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="max-h-[55dvh] overflow-y-auto px-3 pb-4">
              {filteredTeams.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  No teams match &ldquo;{query}&rdquo;.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-1.5">
                  {filteredTeams.map((team) => {
                    const isSelected = favoriteTeam === team.abbrev;
                    const logoUrl = getTeamLogoUrl(
                      team.abbrev,
                      isDark ? "dark" : "light"
                    );
                    return (
                      <button
                        key={team.abbrev}
                        type="button"
                        onClick={() => handleChoose(team.abbrev)}
                        aria-pressed={isSelected}
                        className={cn(
                          "flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors",
                          isSelected
                            ? "border-primary bg-primary/10 text-foreground"
                            : "border-border bg-card text-foreground hover:bg-accent"
                        )}
                      >
                        <Image
                          src={logoUrl}
                          alt=""
                          width={22}
                          height={22}
                          unoptimized
                          className="size-5.5 shrink-0 object-contain"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-bold leading-tight">
                            {team.abbrev}
                          </span>
                          <span className="block truncate text-[11px] leading-tight text-muted-foreground">
                            {team.commonName}
                          </span>
                        </span>
                        {isSelected && (
                          <Check className="size-3.5 shrink-0 text-primary" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <SheetFooter>
              {favoriteTeam ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleClear}
                  className="text-destructive hover:text-destructive"
                >
                  Clear favorite
                </Button>
              ) : (
                <span />
              )}
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setMobileOpen(false)}
              >
                Done
              </Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      </div>

      {/* Desktop searchable Popover */}
      <div className="hidden md:block">
        <Popover
          open={desktopOpen}
          onOpenChange={(open) => {
            setDesktopOpen(open);
            if (!open) setQuery("");
          }}
        >
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant={favoriteTeam ? "secondary" : "outline"}
              size="sm"
              className="w-48 justify-between gap-2"
              aria-label="Favorite team"
            >
              <span className="flex min-w-0 items-center gap-1.5">
                {activeLogo ? (
                  <Image
                    src={activeLogo}
                    alt=""
                    width={16}
                    height={16}
                    unoptimized
                    className="size-4 shrink-0 object-contain"
                  />
                ) : (
                  <Star className="size-3.5 shrink-0 text-muted-foreground" />
                )}
                <span className="truncate">
                  {activeTeam
                    ? `${activeTeam.abbrev} — ${activeTeam.commonName}`
                    : "Favorite team"}
                </span>
              </span>
              <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
            </Button>
          </PopoverTrigger>

          <PopoverContent align="end" className="w-64 p-2">
            <div className="relative mb-2">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search NHL teams…"
                aria-label="Filter NHL teams"
                className="h-8 pl-8 pr-7 text-xs"
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQuery("")}
                  className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              )}
            </div>

            <div className="max-h-64 overflow-y-auto pr-0.5">
              {filteredTeams.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  No teams match &ldquo;{query}&rdquo;.
                </p>
              ) : (
                <div className="space-y-0.5">
                  {filteredTeams.map((team) => {
                    const isSelected = favoriteTeam === team.abbrev;
                    const logoUrl = getTeamLogoUrl(
                      team.abbrev,
                      isDark ? "dark" : "light"
                    );
                    return (
                      <button
                        key={team.abbrev}
                        type="button"
                        onClick={() => handleChoose(team.abbrev)}
                        className={cn(
                          "flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors",
                          isSelected
                            ? "bg-primary/12 font-semibold text-foreground"
                            : "text-foreground hover:bg-accent"
                        )}
                      >
                        <Image
                          src={logoUrl}
                          alt=""
                          width={18}
                          height={18}
                          unoptimized
                          className="size-4.5 shrink-0 object-contain"
                        />
                        <span className="w-8 shrink-0 font-bold">
                          {team.abbrev}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-muted-foreground">
                          {team.commonName}
                        </span>
                        {isSelected && (
                          <Check className="size-3.5 shrink-0 text-primary" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {favoriteTeam && (
              <div className="mt-2 border-t border-border pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={handleClear}
                  className="w-full justify-center text-destructive hover:text-destructive"
                >
                  Clear favorite team
                </Button>
              </div>
            )}
          </PopoverContent>
        </Popover>
      </div>

      {/* Favorite-only filter toggle */}
      {favoriteTeam && (
        <Button
          type="button"
          size="sm"
          variant={onlyFavorite ? "default" : "outline"}
          aria-pressed={onlyFavorite}
          onClick={onToggleOnlyFavorite}
          className="gap-1 px-2.5"
        >
          <Star
            className={cn(
              "size-3.5",
              onlyFavorite ? "fill-current" : "text-muted-foreground"
            )}
          />
          <span className="sm:hidden">Only</span>
          <span className="hidden sm:inline">
            {onlyFavorite ? "Favorite only" : "Only fav"}
          </span>
        </Button>
      )}
    </div>
  );
}
