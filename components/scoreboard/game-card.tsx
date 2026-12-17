"use client";

import Link from "next/link";
import { ArrowUpRight, Tv, Radio } from "lucide-react";
import { Card } from "@/components/ui/card";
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
import { getTeamBarColor } from "@/lib/teams";
import { useIsDarkTheme } from "@/lib/use-resolved-dark";
import { TeamSide } from "./team-score-row";

interface Props {
  game: NhlScoreboardGame;
  favorite: string | null;
  follow: (code: string) => void;
  open: () => void;
}

export function GameCard({ game, favorite, follow, open }: Props) {
  const dark = useIsDarkTheme();
  const { awayTeam: away, homeTeam: home } = game;
  const live = isGameLive(game);
  const upcoming = isGameUpcoming(game);
  const note = upcoming
    ? getBroadcastSummary(game.tvBroadcasts) || "Broadcast TBD"
    : live
      ? getLatestGoalSummary(game.goals) || "In progress"
      : getFinalGameFooter(game);
  const status = getGameStatusLabel(game) ?? game.gameState;
  const situation = live && getLiveSituationBadge(game);
  const side = (team: typeof away) => (
    <TeamSide
      team={team}
      favorite={favorite === team.abbrev}
      follow={follow}
      upcoming={upcoming}
      dark={dark}
    />
  );
  const colors = [away, home].map((team) => getTeamBarColor(team.abbrev, dark));
  return (
    <Card
      className="match"
      data-live={live}
      style={{
        backgroundImage:
          "linear-gradient(105deg," +
          colors[0] +
          "15, transparent 42%, transparent 58%," +
          colors[1] +
          "15)",
      }}
    >
      <button
        className="open-match"
        onClick={open}
        aria-label={away.abbrev + " at " + home.abbrev + " quick view"}
      />
      <div className="match-meta">
        <b>{live ? "Live" : upcoming ? "Upcoming" : status}</b>
        <span className="truncate">{game.venue?.default}</span>
      </div>
      <div className="faceoff">
        {side(away)}
        <div className="result">
          {upcoming ? (
            <>
              <small>Puck drop</small>
              <LocalDateTime
                iso={game.startTimeUTC}
                options={{ hour: "numeric", minute: "2-digit" }}
                fallback="TBD"
              />
            </>
          ) : (
            <>
              <small>{live ? status : "Score"}</small>
              <strong>
                {away.score ?? 0} <i>&ndash;</i> {home.score ?? 0}
              </strong>
              {situation && <small>{situation}</small>}
            </>
          )}
        </div>
        {side(home)}
      </div>
      <div className="match-foot">
        {upcoming ? <Tv size={14} /> : <Radio size={14} />}
        <span className="truncate">{note}</span>
        <Link href={"/game/" + game.id + (upcoming ? "/preview" : "")}>
          {upcoming ? "Preview" : "Game Center"} <ArrowUpRight size={14} />
        </Link>
      </div>
    </Card>
  );
}
