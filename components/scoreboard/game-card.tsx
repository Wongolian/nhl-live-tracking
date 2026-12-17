"use client";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, ChevronLeft, ChevronRight, Star } from "lucide-react";
import { LocalDateTime } from "@/components/ui/local-date-time";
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
import type { NhlScoreboardGame } from "@/lib/nhl";
import { getTeamByAbbrev, getTeamLogoUrl } from "@/lib/teams";
import { jersey } from "@/lib/jersey";

interface Props {
  game: NhlScoreboardGame;
  favorite: string | null;
  follow: (code: string) => void;
  open: () => void;
  feature?: { index: number; count: number; move: (by: number) => void };
}
export function GameCard({ game, favorite, follow, open, feature }: Props) {
  const { awayTeam: away, homeTeam: home } = game;
  const live = isGameLive(game),
    future = isGameUpcoming(game);
  const status = getGameStatusLabel(game) ?? game.gameState;
  const note = future
    ? getBroadcastSummary(game.tvBroadcasts) || game.venue?.default
    : live
      ? getLiveSituationBadge(game) || getLatestGoalSummary(game.goals)
      : getFinalGameFooter(game);
  const side = (team: typeof away) => {
    const code = team.abbrev,
      club = getTeamByAbbrev(code);
    return (
      <div className="ot-side" style={jersey(code)}>
        {feature && (
          <span aria-hidden="true" className="ot-ghost">
            {code}
          </span>
        )}
        <Image
          unoptimized
          fetchPriority={feature ? "high" : "auto"}
          loading={feature ? "eager" : "lazy"}
          width={feature ? 190 : 54}
          height={feature ? 190 : 54}
          src={getTeamLogoUrl(code, "dark")}
          alt=""
        />
        <div>
          <small>{club?.placeName}</small>
          <strong>{club?.commonName ?? code}</strong>
          <span>
            {future
              ? team.record
              : team.sog != null
                ? team.sog + " SOG"
                : team.record}
          </span>
        </div>
        {!feature && <b>{future ? "" : (team.score ?? 0)}</b>}
        <button
          aria-label={"Favorite " + code}
          aria-pressed={favorite === code}
          onClick={() => follow(code)}
        >
          <Star size={16} fill={favorite === code ? "currentColor" : "none"} />
        </button>
      </div>
    );
  };
  return (
    <article
      className={feature ? "ot-feature" : "ot-fixture"}
      data-live={live}
      aria-label={away.abbrev + " at " + home.abbrev}
    >
      <button
        className="open-match"
        onClick={open}
        aria-label={away.abbrev + " at " + home.abbrev + " quick view"}
      />
      {side(away)}
      {side(home)}
      <div className="ot-state">
        <small>
          {live ? "Live · " + status : future ? "Puck drop" : status}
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
        href={"/game/" + game.id}
        aria-label={"Open " + away.abbrev + " at " + home.abbrev}
      >
        <span>{future ? "Preview" : "Game Center"}</span>
        <ArrowUpRight size={17} />
      </Link>
      {feature && feature.count > 1 && (
        <div className="ot-turn">
          <button
            aria-label="Previous featured game"
            onClick={() => feature.move(-1)}
          >
            <ChevronLeft size={18} />
          </button>
          <span>
            {feature.index + 1} / {feature.count}
          </span>
          <button
            aria-label="Next featured game"
            onClick={() => feature.move(1)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      )}
    </article>
  );
}
