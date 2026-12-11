"use client";

import { useMemo, useState } from "react";
import { Avatar, Button, Drawer, SearchField } from "@heroui/react";
import { getAllTeams, getTeamLogoUrl } from "../../lib/teams";
import { useIsDarkTheme } from "../../lib/useThemeState";

const ALL_TEAMS = getAllTeams();

export default function FavoriteTeamDrawer({
  favoriteTeam,
  onSelectFavorite,
  onClearFavorite,
}) {
  const isDark = useIsDarkTheme();
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");

  const filteredTeams = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ALL_TEAMS;
    return ALL_TEAMS.filter(
      (team) =>
        team.abbrev.toLowerCase().includes(q) ||
        team.commonName.toLowerCase().includes(q) ||
        team.fullName.toLowerCase().includes(q)
    );
  }, [query]);

  const handleSelect = (abbrev) => {
    onSelectFavorite?.(abbrev);
    setQuery("");
    setIsOpen(false);
  };

  const handleClear = () => {
    onClearFavorite?.();
    setQuery("");
    setIsOpen(false);
  };

  return (
    <Drawer>
      <Button
        size="sm"
        variant={favoriteTeam ? "secondary" : "outline"}
        className="shrink-0 gap-1.5 px-2.5 text-xs"
        aria-label={
          favoriteTeam
            ? `Favorite team: ${favoriteTeam}. Change favorite team`
            : "Choose favorite team"
        }
        onPress={() => setIsOpen(true)}
      >
        <span aria-hidden="true">{favoriteTeam ? "★" : "☆"}</span>
        <span>{favoriteTeam ?? "Favorite"}</span>
      </Button>

      <Drawer.Backdrop
        variant="blur"
        isOpen={isOpen}
        onOpenChange={(open) => {
          setIsOpen(open);
          if (!open) setQuery("");
        }}
      >
        <Drawer.Content placement="bottom">
          <Drawer.Dialog
            aria-label="Choose favorite team"
            className="max-h-[82dvh]"
          >
            <Drawer.Handle />
            <Drawer.CloseTrigger />
            <Drawer.Header className="pb-2">
              <Drawer.Heading>Favorite team</Drawer.Heading>
            </Drawer.Header>

            <div className="px-4 pb-3">
              <SearchField
                aria-label="Filter NHL teams"
                variant="secondary"
                value={query}
                onChange={setQuery}
                className="w-full"
              >
                <SearchField.Group className="w-full">
                  <SearchField.SearchIcon />
                  <SearchField.Input
                    placeholder="Search team or city…"
                    className="w-full text-sm"
                  />
                  <SearchField.ClearButton />
                </SearchField.Group>
              </SearchField>
            </div>

            <Drawer.Body className="px-4 pb-4">
              {filteredTeams.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted">
                  No teams match &ldquo;{query}&rdquo;.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {filteredTeams.map((team) => {
                    const isSelected = favoriteTeam === team.abbrev;
                    const logoUrl = getTeamLogoUrl(
                      team.abbrev,
                      isDark ? "dark" : "light"
                    );
                    return (
                      <Button
                        key={team.abbrev}
                        size="sm"
                        variant={isSelected ? "primary" : "outline"}
                        aria-pressed={isSelected}
                        className="h-auto w-full justify-start gap-2 rounded-xl px-2.5 py-2 text-left"
                        onPress={() => handleSelect(team.abbrev)}
                      >
                        <Avatar
                          size="sm"
                          className="size-6 shrink-0 bg-surface-secondary"
                        >
                          <Avatar.Image
                            src={logoUrl}
                            alt={team.abbrev}
                            loading="lazy"
                          />
                          <Avatar.Fallback className="text-[9px] font-semibold">
                            {team.abbrev}
                          </Avatar.Fallback>
                        </Avatar>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-semibold leading-tight">
                            {team.abbrev}
                          </span>
                          <span
                            className={
                              isSelected
                                ? "block truncate text-[11px] leading-tight opacity-85"
                                : "block truncate text-[11px] leading-tight text-muted"
                            }
                          >
                            {team.commonName}
                          </span>
                        </span>
                      </Button>
                    );
                  })}
                </div>
              )}
            </Drawer.Body>

            <Drawer.Footer className="flex items-center justify-between gap-2 border-t border-separator pt-3">
              {favoriteTeam ? (
                <Button
                  size="sm"
                  variant="danger-soft"
                  onPress={handleClear}
                >
                  Clear favorite
                </Button>
              ) : (
                <span />
              )}
              <Button size="sm" variant="secondary" slot="close">
                Done
              </Button>
            </Drawer.Footer>
          </Drawer.Dialog>
        </Drawer.Content>
      </Drawer.Backdrop>
    </Drawer>
  );
}
