"use client";

import Image from "next/image";
import { Star } from "lucide-react";
import type { NhlTeamSummary } from "@/lib/nhl";
import { getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";

interface TeamScoreRowProps {
  team: NhlTeamSummary;
  isLeading: boolean;
  isUpcoming?: boolean;
  isFavorite?: boolean;
  onToggleFavorite?: (abbrev: string) => void;
}

export function TeamScoreRow({
  team,
  isLeading,
  isUpcoming = false,
  isFavorite = false,
  onToggleFavorite,
}: TeamScoreRowProps) {
  const isDark = useIsDarkTheme();
  const logoSrc =
    getTeamLogoUrl(team.abbrev, isDark ? "dark" : "light") || team.logo;

  return (
    <div className="grid grid-cols-[auto_auto_1fr_auto_auto] items-center gap-2">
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
          "inline-flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
          isFavorite
            ? "bg-primary/12 text-primary"
            : "text-muted-foreground/55 hover:bg-accent hover:text-foreground"
        )}
      >
        <Star
          className={cn("size-3.5", isFavorite && "fill-current")}
        />
      </button>

      <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary/65 p-1">
        {logoSrc ? (
          <Image
            src={logoSrc}
            alt={team.abbrev}
            width={24}
            height={24}
            unoptimized
            className="size-6 object-contain"
          />
        ) : (
          <span className="text-[10px] font-bold text-muted-foreground">
            {team.abbrev}
          </span>
        )}
      </div>

      <div className="flex min-w-0 items-baseline gap-1.5">
        <span
          className={cn(
            "text-sm tracking-tight",
            isLeading || isUpcoming
              ? "font-bold text-foreground"
              : "font-semibold text-muted-foreground"
          )}
        >
          {team.abbrev}
        </span>
        <span className="truncate text-xs text-muted-foreground">
          {team.name?.default ?? team.commonName?.default}
        </span>
      </div>

      {isUpcoming ? (
        <span className="col-span-2 text-right text-xs font-medium tabular-nums text-muted-foreground">
          {team.record ?? ""}
        </span>
      ) : (
        <>
          <span className="w-8 text-right text-xs tabular-nums text-muted-foreground">
            {team.sog ?? ""}
          </span>
          <span
            className={cn(
              "min-w-7 text-right text-lg tabular-nums tracking-tight",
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
