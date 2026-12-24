"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Star } from "lucide-react";
import { preload } from "swr";
import { LocalDateTime } from "@/components/ui/local-date-time";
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
  isGameLive,
  isGameUpcoming,
} from "@/lib/gameStatus";
import { jersey } from "@/lib/jersey";
import type { NhlScoreboardGame, NhlTeamSummary } from "@/lib/nhl";
import { getTeamByAbbrev, getTeamLogoUrl } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";

interface GameCardProps {
  game: NhlScoreboardGame;
  favoriteTeam: string | null;
  onToggleFavorite: (abbrev: string) => void;
  onOpenGame: (game: NhlScoreboardGame) => void;
  onPreloadModal?: () => void;
  feature?: boolean;
}

export function GameCard({
  game,
  favoriteTeam,
  onToggleFavorite,
  onOpenGame,
  onPreloadModal,
  feature = false,
}: GameCardProps) {
  const isDark = useIsDarkTheme();
  const { awayTeam: away, homeTeam: home } = game;
  const live = isGameLive(game);
  const future = isGameUpcoming(game);
  const status = getGameStatusLabel(game) ?? game.gameState ?? "FINAL";
  const note = future
    ? getBroadcastSummary(game.tvBroadcasts) || game.venue?.default
    : live
      ? getLiveSituationBadge(game) || getLatestGoalSummary(game.goals)
      : getFinalGameFooter(game);

  const handlePreload = () => {
    preload(gameDetailsKey(game.id), jsonFetcher);
    onPreloadModal?.();
  };

  const renderSide = (team: NhlTeamSummary) => {
    const code = team.abbrev;
    const club = getTeamByAbbrev(code);
    const logoUrl =
      getTeamLogoUrl(code, feature || isDark ? "dark" : "light") || team.logo;
    return (
      <div className="ot-side" style={jersey(code)}>
        {feature && (
          <span aria-hidden="true" className="ot-ghost">
            {code}
          </span>
        )}
        {logoUrl && (
          <Image
            unoptimized
            fetchPriority={feature ? "high" : "auto"}
            loading={feature ? "eager" : "lazy"}
            width={feature ? 190 : 54}
            height={feature ? 190 : 54}
            src={logoUrl}
            alt=""
          />
        )}
        <div>
          <small>{club?.placeName ?? team.placeName?.default ?? ""}</small>
          <strong>{club?.commonName ?? team.commonName?.default ?? code}</strong>
          <span>
            {future
              ? team.record
              : team.sog != null
                ? `${team.sog} SOG`
                : team.record}
          </span>
        </div>
        {!feature && <b>{future ? "" : (team.score ?? 0)}</b>}
        <button
          type="button"
          aria-label={`Favorite ${code}`}
          aria-pressed={favoriteTeam === code}
          onClick={() => onToggleFavorite(code)}
        >
          <Star
            size={16}
            fill={favoriteTeam === code ? "currentColor" : "none"}
          />
        </button>
      </div>
    );
  };

  return (
    <article
      className={feature ? "ot-feature" : "ot-fixture"}
      data-live={live}
      aria-label={`${away.abbrev} at ${home.abbrev}`}
    >
      <button
        type="button"
        className="open-match"
        onClick={() => onOpenGame(game)}
        onMouseEnter={handlePreload}
        onFocus={handlePreload}
        aria-label={`${away.abbrev} at ${home.abbrev} quick view`}
      />
      {renderSide(away)}
      {renderSide(home)}
      <div className="ot-state">
        <small>
          {live ? `Live · ${status}` : future ? "Puck drop" : status}
        </small>
        {future ? (
          <LocalDateTime
            iso={game.startTimeUTC}
            options={{ hour: "numeric", minute: "2-digit" }}
            fallback="TBD"
          />
        ) : feature ? (
          <strong>
            {away.score ?? 0}
            <i>–</i>
            {home.score ?? 0}
          </strong>
        ) : null}
        <span>{feature ? game.venue?.default : note}</span>
      </div>
      <Link
        prefetch={false}
        href={`/game/${game.id}`}
        aria-label={`${future ? "Preview" : "Game Center"} ${away.abbrev} at ${home.abbrev}`}
      >
        <span>{future ? "Preview" : "Game Center"}</span>
        <ArrowUpRight size={17} aria-hidden="true" />
      </Link>
    </article>
  );
}
