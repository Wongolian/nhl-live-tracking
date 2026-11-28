"use client";

import { Avatar } from "@heroui/react";

export default function TeamScoreRow({
  team,
  isLeading,
  isUpcoming = false,
  isFavorite = false,
  onToggleFavorite,
}) {
  const handleFavoriteClick = (e) => {
    e.stopPropagation();
    onToggleFavorite?.(team.abbrev);
  };

  return (
    <div className="grid grid-cols-[auto_auto_1fr_auto_auto] items-center gap-2">
      <button
        type="button"
        onClick={handleFavoriteClick}
        aria-label={
          isFavorite
            ? `Remove ${team.abbrev} as favorite team`
            : `Set ${team.abbrev} as favorite team`
        }
        title={isFavorite ? "Favorite team" : "Set as favorite team"}
        className={
          isFavorite
            ? "text-amber-500 hover:text-amber-400 text-sm leading-none transition cursor-pointer"
            : "text-neutral-300 dark:text-neutral-600 hover:text-amber-400 text-sm leading-none transition cursor-pointer"
        }
      >
        {isFavorite ? "★" : "☆"}
      </button>

      <Avatar className="size-7 sm:size-8 shrink-0 bg-neutral-100 dark:bg-neutral-800 ring-1 ring-neutral-200/70 dark:ring-neutral-700/70">
        <Avatar.Image src={team.logo} alt={team.abbrev} />
        <Avatar.Fallback className="text-[10px] font-semibold text-neutral-800 dark:text-neutral-100">
          {team.abbrev}
        </Avatar.Fallback>
      </Avatar>

      <div className="min-w-0 flex items-baseline gap-1.5">
        <span className="text-xs sm:text-sm font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
          {team.abbrev}
        </span>
        <span className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-300 truncate">
          {team.name?.default}
        </span>
      </div>

      {isUpcoming ? (
        <span className="col-span-2 text-xs font-medium tabular-nums text-neutral-600 dark:text-neutral-300 text-right">
          {team.record ?? ""}
        </span>
      ) : (
        <>
          <span className="text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums w-6 text-right">
            {team.sog ?? ""}
          </span>
          <span
            className={
              isLeading
                ? "text-base sm:text-lg font-extrabold tabular-nums text-neutral-950 dark:text-white min-w-5 text-right"
                : "text-base sm:text-lg font-medium tabular-nums text-neutral-700 dark:text-neutral-300 min-w-5 text-right"
            }
          >
            {team.score ?? 0}
          </span>
        </>
      )}
    </div>
  );
}