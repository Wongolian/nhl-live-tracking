"use client";

import { Avatar, ToggleButton } from "@heroui/react";
import { getTeamLogoUrl } from "../../lib/teams";
import { useIsDarkTheme } from "../../lib/useThemeState";

export default function TeamScoreRow({
  team,
  isLeading,
  isUpcoming = false,
  isFavorite = false,
  onToggleFavorite,
}) {
  const isDark = useIsDarkTheme();
  const logoSrc =
    getTeamLogoUrl(team?.abbrev, isDark ? "dark" : "light") || team?.logo;

  return (
    <div className="grid grid-cols-[auto_auto_1fr_auto_auto] items-center gap-1.5 sm:gap-2">
      <div
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <ToggleButton
          isIconOnly
          size="sm"
          variant="ghost"
          isSelected={isFavorite}
          onChange={() => onToggleFavorite?.(team.abbrev)}
          aria-label={
            isFavorite
              ? `Remove ${team.abbrev} as favorite team`
              : `Set ${team.abbrev} as favorite team`
          }
          className="size-7 min-w-7 rounded-full text-sm text-muted data-[selected=true]:bg-accent-soft data-[selected=true]:text-accent-soft-foreground"
        >
          <span aria-hidden="true">{isFavorite ? "★" : "☆"}</span>
        </ToggleButton>
      </div>

      <Avatar size="sm" className="shrink-0 bg-surface-secondary">
        <Avatar.Image src={logoSrc} alt={team.abbrev} />
        <Avatar.Fallback className="text-[10px] font-semibold">
          {team.abbrev}
        </Avatar.Fallback>
      </Avatar>

      <div className="min-w-0 flex items-baseline gap-1.5">
        <span className="text-xs sm:text-sm font-semibold tracking-tight text-foreground">
          {team.abbrev}
        </span>
        <span className="truncate text-xs sm:text-sm text-muted">
          {team.name?.default}
        </span>
      </div>

      {isUpcoming ? (
        <span className="col-span-2 text-right text-xs font-medium tabular-nums text-muted">
          {team.record ?? ""}
        </span>
      ) : (
        <>
          <span className="w-7 text-right text-xs tabular-nums text-muted">
            {team.sog ?? ""}
          </span>
          <span
            className={
              isLeading
                ? "min-w-6 text-right text-base sm:text-lg font-bold tabular-nums text-foreground"
                : "min-w-6 text-right text-base sm:text-lg font-medium tabular-nums text-muted"
            }
          >
            {team.score ?? 0}
          </span>
        </>
      )}
    </div>
  );
}
