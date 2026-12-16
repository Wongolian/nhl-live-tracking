"use client";

import Image from "next/image";
import { Star } from "lucide-react";
import type { NhlTeamSummary } from "@/lib/nhl";
import { getTeamBarColor, getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";

interface TeamScoreRowProps {
  team: NhlTeamSummary;
  isLeading: boolean;
  isLosing?: boolean;
  isUpcoming?: boolean;
  isFavorite?: boolean;
  onToggleFavorite?: (abbrev: string) => void;
}

export function TeamScoreRow({
  team,
  isLeading,
  isLosing = false,
  isUpcoming = false,
  isFavorite = false,
  onToggleFavorite,
}: TeamScoreRowProps) {
  const isDark = useIsDarkTheme();
  const logoSrc =
    getTeamLogoUrl(team.abbrev, isDark ? "dark" : "light") || team.logo;
  const accentColor = getTeamBarColor(team.abbrev, isDark);

  return (
    <div
      className={cn(
        "grid grid-cols-[auto_auto_1fr_auto_auto] items-center gap-2.5",
        isLosing && (isDark ? "opacity-55" : "opacity-80")
      )}
    >
      <div className="flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className="h-7 w-1 shrink-0 rounded-full"
          style={{ backgroundColor: accentColor }}
        />
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite?.(team.abbrev);
          }}
          onKeyDown={(e) => e.stopPropagation()}
          aria-pressed={isFavorite}
          aria-label={
            isFavorite
              ? `Remove ${team.abbrev} as favorite team`
              : `Set ${team.abbrev} as favorite team`
          }
          className={cn(
            "inline-flex size-6 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isFavorite
              ? "bg-primary/12 text-primary"
              : "text-muted-foreground/55 hover:bg-accent hover:text-foreground"
          )}
        >
          <Star
            className={cn("size-3.5", isFavorite && "fill-current")}
          />
        </button>
      </div>

      <div
        className={cn(
          "flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full border p-0 transition-colors",
          !isDark && "border-border/80 bg-muted/55"
        )}
        style={
          isDark
            ? {
                backgroundColor: `${accentColor}22`,
                borderColor: `${accentColor}50`,
              }
            : undefined
        }
      >
        {logoSrc ? (
          <Image
            src={logoSrc}
            alt={team.abbrev}
            width={48}
            height={48}
            unoptimized
            className="size-full scale-125 object-contain drop-shadow-xs"
          />
        ) : (
          <span className="text-xs font-bold text-muted-foreground">
            {team.abbrev}
          </span>
        )}
      </div>

      <div className="flex min-w-0 items-baseline gap-1.5">
        <span
          className={cn(
            "text-base tracking-tight",
            isLeading || isUpcoming
              ? "font-extrabold text-foreground"
              : "font-semibold text-muted-foreground"
          )}
        >
          {team.abbrev}
        </span>
        <span className="truncate text-xs text-muted-foreground sm:text-[0.8125rem]">
          {team.name?.default ?? team.commonName?.default}
        </span>
      </div>

      {isUpcoming ? (
        <span className="col-span-2 text-right text-xs font-medium tabular-nums text-muted-foreground">
          {team.record ?? ""}
        </span>
      ) : (
        <>
          <span className="w-9 text-right text-xs font-medium tabular-nums text-muted-foreground">
            {team.sog ?? ""}
          </span>
          <span
            className={cn(
              "min-w-8 text-right text-xl tabular-nums tracking-tight",
              isLeading
                ? "font-extrabold text-foreground"
                : "font-semibold text-muted-foreground"
            )}
          >
            {team.score ?? 0}
          </span>
        </>
      )}
    </div>
  );
}
