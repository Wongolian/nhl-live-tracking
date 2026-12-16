"use client";

import { preload } from "swr";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { LocalDateTime } from "@/components/ui/local-date-time";
import { Separator } from "@/components/ui/separator";
import { gameDetailsKey } from "@/lib/cacheKeys";
import { jsonFetcher } from "@/lib/fetcher";
import {
  getBroadcastSummary,
  getFinalGameFooter,
  getLatestGoalSummary,
  getLiveSituationBadge,
} from "@/lib/game-helpers";
import {
  getGameStatusLabel,
  isGameFinished,
  isGameLive,
  isGameUpcoming,
} from "@/lib/gameStatus";
import type { NhlScoreboardGame } from "@/lib/nhl";
import { getTeamBarColor } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { cn } from "@/lib/utils";
import { TeamScoreRow } from "./team-score-row";

const START_TIME_OPTIONS: Intl.DateTimeFormatOptions = {
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
};

interface GameCardProps {
  game: NhlScoreboardGame;
  favoriteTeam: string | null;
  onToggleFavorite: (abbrev: string) => void;
  onOpenGame: (game: NhlScoreboardGame) => void;
  onPreloadModal: () => void;
}

export function GameCard({
  game,
  favoriteTeam,
  onToggleFavorite,
  onOpenGame,
  onPreloadModal,
}: GameCardProps) {
  const { awayTeam, homeTeam } = game;
  const isLive = isGameLive(game);
  const isUpcoming = isGameUpcoming(game);
  const isFavoriteGame =
    Boolean(favoriteTeam) &&
    (awayTeam.abbrev === favoriteTeam || homeTeam.abbrev === favoriteTeam);

  const broadcasts = getBroadcastSummary(game.tvBroadcasts);
  const statusLabel = getGameStatusLabel(game);
  const situationBadge = isLive ? getLiveSituationBadge(game) : null;

  const footerText = isUpcoming
    ? broadcasts || "Broadcast TBD"
    : isLive
      ? getLatestGoalSummary(game.goals) ||
        broadcasts ||
        "In progress • Click for boxscore"
      : getFinalGameFooter(game);

  const handleCardClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button, a")) return;
    onOpenGame(game);
  };

  const handlePreload = () => {
    preload(gameDetailsKey(game.id), jsonFetcher);
    onPreloadModal();
  };

  const awayScore = awayTeam.score ?? 0;
  const homeScore = homeTeam.score ?? 0;
  const isDark = useIsDarkTheme();
  const isFinished = isGameFinished(game);
  const awayLeading = awayScore > homeScore;
  const homeLeading = homeScore > awayScore;
  const awayColor = getTeamBarColor(awayTeam.abbrev, isDark);
  const homeColor = getTeamBarColor(homeTeam.abbrev, isDark);
  const awayTint = isFinished && homeLeading ? "0d" : "24";
  const homeTint = isFinished && awayLeading ? "0d" : "24";

  return (
    <Card
      role="button"
      tabIndex={0}
      onClick={handleCardClick}
      onMouseEnter={handlePreload}
      onFocus={handlePreload}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpenGame(game);
        }
      }}
      aria-label={`${awayTeam.abbrev} at ${homeTeam.abbrev} — open ${isUpcoming ? "preview" : "boxscore"}`}
      style={
        isDark
          ? {
              backgroundImage: `linear-gradient(180deg, ${awayColor}${awayTint} 0%, transparent 45%, transparent 55%, ${homeColor}${homeTint} 100%)`,
            }
          : undefined
      }
      className={cn(
        "group relative h-full w-full min-w-0 cursor-pointer justify-between overflow-hidden transition-all duration-150 outline-none hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        isFavoriteGame && "border-primary/60 ring-1 ring-primary/35"
      )}
    >

      {/* Header row: status + venue */}
      <div className="flex items-center justify-between gap-2 px-3.5 pt-3 pb-2 text-xs">
        {isUpcoming ? (
          <>
            <Badge variant="secondary" className="shrink-0 tabular-nums">
              <LocalDateTime
                iso={game.startTimeUTC}
                options={START_TIME_OPTIONS}
                fallback="TBD"
              />
            </Badge>
            <span className="min-w-0 truncate text-right text-[0.6875rem] text-muted-foreground">
              {game.venue?.default ?? ""}
            </span>
          </>
        ) : (
          <>
            <span className="min-w-0 truncate text-[0.6875rem] text-muted-foreground">
              {game.venue?.default ?? ""}
            </span>
            <div className="flex shrink-0 items-center gap-1.5">
              {situationBadge && (
                <Badge variant="warning" className="px-1.5">
                  {situationBadge}
                </Badge>
              )}
              <Badge
                variant={isLive ? "live-solid" : "secondary"}
                className="gap-1.5 tabular-nums"
              >
                {isLive && (
                  <span
                    aria-hidden="true"
                    className="size-1.5 rounded-full bg-current animate-pulse motion-reduce:animate-none"
                  />
                )}
                {statusLabel ?? game.gameState ?? "FINAL"}
              </Badge>
            </div>
          </>
        )}
      </div>

      {/* Team score rows */}
      <div className="flex flex-1 flex-col justify-center gap-2.5 px-3.5 py-1.5">
        {!isUpcoming && (
          <div className="-mb-1 flex items-center justify-end gap-2 text-[0.625rem] font-semibold tracking-wider text-muted-foreground/80">
            <span className="w-9 text-right">SOG</span>
            <span className="min-w-8 text-right">G</span>
          </div>
        )}

        <TeamScoreRow
          team={awayTeam}
          isUpcoming={isUpcoming}
          isFavorite={awayTeam.abbrev === favoriteTeam}
          onToggleFavorite={onToggleFavorite}
          isLeading={awayLeading}
          isLosing={isFinished && homeLeading}
        />
        <TeamScoreRow
          team={homeTeam}
          isUpcoming={isUpcoming}
          isFavorite={homeTeam.abbrev === favoriteTeam}
          onToggleFavorite={onToggleFavorite}
          isLeading={homeLeading}
          isLosing={isFinished && awayLeading}
        />
      </div>

      {/* Footer summary */}
      <div className="mt-2">
        <Separator className="opacity-70" />
        <div className="flex items-center justify-center bg-muted/50 px-3.5 py-2 text-[0.6875rem] text-muted-foreground dark:bg-muted/20">
          <span className="truncate text-center tabular-nums">{footerText}</span>
        </div>
      </div>
    </Card>
  );
}
