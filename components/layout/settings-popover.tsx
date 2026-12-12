"use client";

import { useState } from "react";
import Image from "next/image";
import { useTheme } from "next-themes";
import { Monitor, Moon, Settings, Star, Sun, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { setStoredFavoriteTeam, useFavoriteTeam } from "@/lib/favorites";
import { getAllTeams, getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";

const ALL_TEAMS = [...getAllTeams()].sort((a, b) =>
  a.fullName.localeCompare(b.fullName)
);

const THEME_OPTIONS = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
] as const;

export function SettingsPopover() {
  const { theme, setTheme } = useTheme();
  const isDark = useIsDarkTheme();
  const favoriteTeam = useFavoriteTeam();
  const [open, setOpen] = useState(false);

  const favLogo = favoriteTeam
    ? getTeamLogoUrl(favoriteTeam, isDark ? "dark" : "light")
    : null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="App settings"
              className="relative"
            >
              <Settings className="size-4" />
              {favoriteTeam && (
                <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-amber-400 ring-2 ring-card" />
              )}
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>
          Settings{favoriteTeam ? ` (${favoriteTeam})` : ""}
        </TooltipContent>
      </Tooltip>

      <PopoverContent align="end" className="w-72 space-y-4 p-4">
        <div>
          <div className="text-sm font-semibold text-foreground">
            Preferences
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Theme and favorite team settings.
          </p>
        </div>

        {/* Appearance */}
        <div className="flex flex-col gap-1.5">
          <div className="text-[0.6875rem] font-semibold uppercase tracking-wider text-muted-foreground">
            Appearance
          </div>
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            value={theme ?? "system"}
            onValueChange={(val) => {
              if (val) setTheme(val);
            }}
            className="w-full"
          >
            {THEME_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              return (
                <ToggleGroupItem
                  key={opt.value}
                  value={opt.value}
                  className={cn(
                    "flex-1 gap-1.5 text-xs font-semibold",
                    (theme ?? "system") === opt.value && "bg-accent text-accent-foreground"
                  )}
                >
                  <Icon className="size-3.5" />
                  {opt.label}
                </ToggleGroupItem>
              );
            })}
          </ToggleGroup>
        </div>

        {/* Favorite Team */}
        <div className="space-y-2 border-t border-border pt-3">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[0.6875rem] font-semibold uppercase tracking-wider text-muted-foreground">
              <Star className="size-3 fill-amber-400 text-amber-500" />
              Favorite Team
            </span>
            {favoriteTeam && (
              <div className="flex items-center gap-1">
                <Badge
                  variant="secondary"
                  className="h-5 gap-1 px-1.5 text-[0.6875rem] font-bold"
                >
                  {favLogo && (
                    <Image
                      src={favLogo}
                      alt={favoriteTeam}
                      width={14}
                      height={14}
                      className="size-3.5 object-contain"
                    />
                  )}
                  {favoriteTeam}
                </Badge>
                <button
                  type="button"
                  aria-label="Clear favorite team"
                  onClick={() => setStoredFavoriteTeam(null)}
                  className="inline-flex size-5 cursor-pointer items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              </div>
            )}
          </div>

          <Select
            value={favoriteTeam ?? "NONE"}
            onValueChange={(val) =>
              setStoredFavoriteTeam(val === "NONE" ? null : val)
            }
          >
            <SelectTrigger aria-label="Choose favorite NHL team">
              <SelectValue placeholder="None selected" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="NONE">None selected</SelectItem>
                {ALL_TEAMS.map((t) => (
                  <SelectItem key={t.abbrev} value={t.abbrev}>
                    {t.abbrev} — {t.fullName}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      </PopoverContent>
    </Popover>
  );
}
